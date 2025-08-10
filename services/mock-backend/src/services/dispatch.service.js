// services/mock-backend/src/services/dispatch.service.js
const { state } = require('../db/memory');
const { save } = require('../db/persist');
const { distanceKm } = require('../utils/haversine');
const { id } = require('../utils/id');
const { CLAIM_WINDOW_SEC, RADIUS_KM } = require('../config');

const timers = new Map();

function onlinePartnersInRadius(store){
  const online = Object.values(state.online).filter(p=>p.online);
  const candidates = online
    .map(p=>({ ...p, dist: distanceKm(store.coords, p.coords) }))
    .filter(p=>p.dist <= RADIUS_KM)
    .sort((a,b)=>a.dist-b.dist);
  return candidates;
}

function clearTimers(orderId){
  if (timers.has(orderId)){
    for (const t of timers.get(orderId)) clearTimeout(t);
    timers.delete(orderId);
  }
}

async function inviteSequential(io, order){
  clearTimers(order.id);
  const store = state.stores.find(s=>s.id===order.storeId);
  const candidates = onlinePartnersInRadius(store);
  if (!candidates.length){
    order.status = 'CANCELLED'; order.cancelReason = 'DISPATCH_FAILED_NO_PARTNERS';
    await save('orders');
    io.to(`order:${order.id}`).emit('order.updated', { order });
    return;
  }
  const ts = [];
  candidates.forEach((p, idx)=>{
    const when = idx * CLAIM_WINDOW_SEC * 1000;
    const t = setTimeout(async ()=>{
      if (order.partnerId || order.status==='CANCELLED') return;
      // partner may have gone offline
      const online = state.online[p.id] && state.online[p.id].online;
      if (!online) return;
      const invite = { id: id(), orderId: order.id, partnerId: p.id, status: 'PENDING',
                       expiresAt: new Date(Date.now() + CLAIM_WINDOW_SEC*1000).toISOString() };
      state.invites.push(invite);
      await save('invites');
      io.to(`partner:${p.id}`).emit('dispatch.invite', {
        orderId: order.id,
        pickup: store.coords,
        drop: order.coords,
        pay: order.items.reduce((a,it)=>a + it.price*it.qty, 0),
        expiresAt: invite.expiresAt
      });
      // expire control
      const exp = setTimeout(async ()=>{
        if (invite.status==='PENDING'){
          invite.status='EXPIRED';
          await save('invites');
          io.to(`partner:${p.id}`).emit('dispatch.expired', { orderId: order.id, partnerId: p.id });
        }
      }, CLAIM_WINDOW_SEC*1000 + 200);
      ts.push(exp);
    }, when);
    ts.push(t);
  });
  timers.set(order.id, ts);
}

async function accept(io, { orderId, partnerId }){
  const order = state.orders.find(o=>o.id===orderId);
  if (!order || order.partnerId || order.status==='CANCELLED') return { ok:false, error:'NOT_ELIGIBLE' };
  // assign
  order.partnerId = partnerId;
  await save('orders');
  // expire other invites
  state.invites = state.invites.map(inv => inv.orderId===orderId
    ? { ...inv, status: inv.partnerId===partnerId ? 'ACCEPTED' : 'EXPIRED' }
    : inv);
  await save('invites');
  clearTimers(orderId);
  io.to(`order:${orderId}`).emit('dispatch.assigned', { orderId, partnerId });
  io.to(`partner:${partnerId}`).emit('dispatch.assigned', { orderId, partnerId });
  return { ok:true };
}

module.exports = { inviteSequential, accept, clearTimers };
