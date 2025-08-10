// services/mock-backend/src/services/feed.service.js
const { state } = require('../db/memory');

function productsForStore(storeId){
  return state.products.filter(p=>p.storeId===storeId);
}
function productsForCity(cityCode){
  const storeIds = state.stores.filter(s=>s.cityCode===cityCode).map(s=>s.id);
  return state.products.filter(p=>storeIds.includes(p.storeId));
}
module.exports = { productsForStore, productsForCity };
