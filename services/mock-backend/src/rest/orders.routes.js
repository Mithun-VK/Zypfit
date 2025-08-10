// services/mock-backend/src/rest/orders.routes.js
const express = require('express');
const router = express.Router();
const { state } = require('../db/memory');
const { save } = require('../db/persist');
const { id } = require('../utils/id');
const { create, get, transition } = require('../services/order.service');
const { inviteSequential } = require('../services/dispatch.service');

function requireRole(role){
  return (req,res,next)=>{
    if (!req.user || req.user.role!==role) return res.status(403).json({ error:'FORBIDDEN' });
    next();
  };
}

router.post('/', requireRole('CUSTOMER'), async (req,res)=>{
  const { items, storeId, address, coords } = req.body || {};
  if (!Array.isArray(items) || items.length===0 || !storeId || !coords || !address){
    return res.status(400).json({ error:'INVALID_BODY' });
  }
  const orderId = id();
  const order = await create({ id: orderId, customerId: req.user.id, storeId, items, coords, address });
  req.io.to(`store:${storeId}`).emit('order.created', { order });
  res.json({ order });
});

router.get('/:id', (req,res)=>{
  const o = get(req.params.id);
  if (!o) return res.status(404).json({ error:'NOT_FOUND' });
  res.json({ order: o });
});

router.post('/:id/confirm', requireRole('STORE'), async (req,res)=>{
  const o = get(req.params.id);
  if (!o || o.storeId!==req.user.id) return res.status(404).json({ error:'NOT_FOUND' });
  if (o.status!=='CREATED') return res.status(400).json({ error:'INVALID_STATE' });
  await transition(o, 'CONFIRMED');
  req.io.to(`order:${o.id}`).emit('order.updated', { order: o });
  await inviteSequential(req.io, o);
  res.json({ order: o });
});

router.post('/:id/ready', requireRole('STORE'), async (req,res)=>{
  const o = get(req.params.id);
  if (!o || o.storeId!==req.user.id) return res.status(404).json({ error:'NOT_FOUND' });
  if (o.status!=='CONFIRMED') return res.status(400).json({ error:'INVALID_STATE' });
  await transition(o, 'READY_FOR_PICKUP');
  req.io.to(`order:${o.id}`).emit('order.updated', { order: o });
  res.json({ order: o });
});

router.post('/:id/status', requireRole('DELIVERY'), async (req,res)=>{
  const o = get(req.params.id);
  if (!o || o.partnerId!==req.user.id) return res.status(404).json({ error:'NOT_FOUND' });
  const { status } = req.body || {};
  if (!status) return res.status(400).json({ error:'INVALID_BODY' });
  try {
    await transition(o, status);
  } catch (e){
    return res.status(400).json({ error: e.message });
  }
  req.io.to(`order:${o.id}`).emit('order.updated', { order: o });
  res.json({ order: o });
});

module.exports = router;
