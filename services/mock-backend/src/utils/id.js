// services/mock-backend/src/utils/id.js
const { v4: uuidv4 } = require('uuid');
function id(){ return uuidv4(); }
function code(prefix='ORD'){ return prefix + '-' + Math.random().toString(36).slice(2,8).toUpperCase(); }
module.exports = { id, code };
