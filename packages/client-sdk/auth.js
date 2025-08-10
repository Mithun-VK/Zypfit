// packages/client-sdk/auth.js
const storage = { _t: null };
function saveToken(t){ storage._t = t; }
function getToken(){ return storage._t; }
module.exports = { saveToken, getToken };
