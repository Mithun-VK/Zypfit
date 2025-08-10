// services/mock-backend/src/rest/auth.routes.js
const express = require('express');
const router = express.Router();
const { state } = require('../db/memory');

router.post('/login', (req,res)=>{
  const { phone, role } = req.body || {};
  if (!phone || !role) return res.status(400).json({ error: 'MISSING_CREDENTIALS' });
  const user = state.users.find(u=>u.phone===phone && u.role===role) || null;
  if (!user) return res.status(401).json({ error: 'INVALID_CREDENTIALS' });
  const token = Buffer.from(JSON.stringify({ id: user.id, role: user.role })).toString('base64');
  return res.json({ token, user });
});

module.exports = router;
