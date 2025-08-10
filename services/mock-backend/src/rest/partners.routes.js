// services/mock-backend/src/rest/partners.routes.js
const express = require('express');
const router = express.Router();
const { state } = require('../db/memory');
const { save } = require('../db/persist');

function requireDelivery(req,res,next){
  const user = req.user;
  if (!user || user.role!=='DELIVERY') return res.status(403).json({ error:'FORBIDDEN' });
  next();
}

router.post('/online', requireDelivery, async (req,res)=>{
  const { coords } = req.body || {};
  const p = state.partners.find(x=>x.id===req.user.id);
  if (!p) return res.status(404).json({ error:'NOT_FOUND' });
  p.online = true; p.coords = coords || p.coords;
  state.online[p.id] = p;
  await save('partners');
  res.json({ ok:true });
});

router.post('/offline', requireDelivery, async (req,res)=>{
  const p = state.partners.find(x=>x.id===req.user.id);
  if (!p) return res.status(404).json({ error:'NOT_FOUND' });
  p.online = false; delete state.online[p.id];
  await save('partners');
  res.json({ ok:true });
});

module.exports = router;
