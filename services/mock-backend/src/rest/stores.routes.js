// services/mock-backend/src/rest/stores.routes.js
const express = require('express');
const router = express.Router();
const { state } = require('../db/memory');
const { distanceKm } = require('../utils/haversine');

router.get('/', (req,res)=>{
  const { lat, lng, radius } = req.query;
  if (!lat || !lng) return res.json(state.stores);
  const r = radius ? Number(radius) : 5;
  const origin = { lat: Number(lat), lng: Number(lng) };
  const list = state.stores
    .map(s=>({ ...s, _dist: distanceKm(origin, s.coords) }))
    .filter(s=>s._dist <= r)
    .map(({_dist, ...s})=>s);
  res.json(list);
});

module.exports = router;
