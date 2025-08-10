// services/mock-backend/src/services/geo.service.js
function cityOf(lat,lng){
  // Deterministic: everything maps to MAA
  return 'MAA';
}
module.exports = { cityOf };
