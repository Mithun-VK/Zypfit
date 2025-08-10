// services/mock-backend/src/services/order.service.js
const { state } = require('../db/memory');
const { save } = require('../db/persist');
const { code } = require('../utils/id');
const { OrderStatus } = require('../../../../packages/contracts');

function get(id){ return state.orders.find(o=>o.id===id); }

function update(order, patch){
  Object.assign(order, patch, { updatedAt: new Date().toISOString() });
  return order;
}

async function create({ id, customerId, storeId, items, coords, address }){
  const o = {
    id, code: code('ORD'), customerId, storeId, items, coords, address,
    status: 'CREATED', partnerId: null, cancelReason: null,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
  };
  state.orders.push(o);
  await save('orders');
  return o;
}

async function transition(order, next){
  const valid = {
    'CREATED': ['CONFIRMED','CANCELLED'],
    'CONFIRMED': ['READY_FOR_PICKUP','CANCELLED'],
    'READY_FOR_PICKUP': ['PICKED_UP','CANCELLED'],
    'PICKED_UP': ['IN_TRANSIT','CANCELLED'],
    'IN_TRANSIT': ['DELIVERED','CANCELLED'],
    'DELIVERED': [], 'CANCELLED': []
  };
  if (!valid[order.status].includes(next) && !(next==='CANCELLED')){
    throw new Error(`Invalid transition ${order.status} -> ${next}`);
  }
  update(order, { status: next });
  await save('orders');
  return order;
}

module.exports = { get, update, create, transition };
