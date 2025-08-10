// services/mock-backend/src/config.js
require('dotenv').config();
module.exports = {
  PORT: process.env.PORT ? Number(process.env.PORT) : 4000,
  WS_PATH: process.env.WS_PATH || '/ws',
  CLAIM_WINDOW_SEC: process.env.CLAIM_WINDOW_SEC ? Number(process.env.CLAIM_WINDOW_SEC) : 10,
  RADIUS_KM: process.env.RADIUS_KM ? Number(process.env.RADIUS_KM) : 5,
  PERSIST: (process.env.PERSIST || 'true').toLowerCase() === 'true'
};
