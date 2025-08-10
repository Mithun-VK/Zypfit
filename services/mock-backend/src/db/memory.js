// services/mock-backend/src/db/memory.js
const state = {
  users: [], stores: [], products: [], partners: [], orders: [], invites: [], online: {}
};
module.exports = {
  state,
  set(k, v){ state[k] = v; },
  get(k){ return state[k]; }
};
