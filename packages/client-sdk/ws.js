// packages/client-sdk/ws.js
const io = require('socket.io-client');

let socket = null;
function connect(base='http://localhost:4000', path='/ws', token=null){
  socket = io(base, { path, auth: token ? { token } : {}, transports: ['websocket'] });
  return socket;
}
function on(evt, handler){ if (socket) socket.on(evt, handler); }
function off(evt, handler){ if (socket) socket.off(evt, handler); }
function emit(evt, payload){ return new Promise(resolve=>{ socket.emit(evt, payload, (ack)=>resolve(ack)); }); }
function join(room){ return emit('join', { room }); }
module.exports = { connect, on, off, emit, join };
