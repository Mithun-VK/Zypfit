// services/mock-backend/src/rest/products.routes.js
const express = require('express');
const router = express.Router();
const { state } = require('../db/memory');
const { save } = require('../db/persist');
const { id } = require('../utils/id');

function requireStore(req,res,next){
  const user = req.user;
  if (!user || user.role!=='STORE') return res.status(403).json({ error:'FORBIDDEN' });
  next();
}

router.get('/', (req,res)=>{
  const { storeId } = req.query;
  const list = storeId ? state.products.filter(p=>p.storeId===storeId) : state.products;
  res.json(list);
});

router.post('/', requireStore, async (req,res)=>{
  const { title, price, stock } = req.body || {};
  const n = { id: id(), storeId: req.user.id, title, price, stock };
  state.products.push(n);
  await save('products');
  req.io.to(`store:${req.user.id}`).emit('product.updated', { product: n });
  res.json(n);
});

router.put('/:id', requireStore, async (req,res)=>{
  const p = state.products.find(x=>x.id===req.params.id && x.storeId===req.user.id);
  if (!p) return res.status(404).json({ error: 'NOT_FOUND' });
  Object.assign(p, req.body || {});
  await save('products');
  req.io.to(`store:${req.user.id}`).emit('product.updated', { product: p });
  res.json(p);
});

module.exports = router;
