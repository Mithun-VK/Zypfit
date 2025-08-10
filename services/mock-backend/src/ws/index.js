// services/mock-backend/src/ws/index.js
const { Server } = require('socket.io');
const { WS_PATH } = require('../config');
const { state } = require('../db/memory');
const { accept } = require('../services/dispatch.service');

function parseToken(token){
  try { return JSON.parse(Buffer.from(token, 'base64').toString('utf8')); }
  catch { return null; }
}

function init(server){
  const io = new Server(server, { path: WS_PATH, cors: { origin: '*' } });
  io.on('connection', (socket)=>{
    const auth = socket.handshake.auth || {};
    const session = auth.token ? parseToken(auth.token) : null;
    socket.data.user = session;

    socket.on('join', ({ room }, ack)=>{ socket.join(room); ack && ack({ ok:true }); });

    socket.on('partner.accept', async (payload, ack)=>{
      const user = socket.data.user;
      if (!user || user.role!=='DELIVERY') return ack && ack({ ok:false, error:'FORBIDDEN' });
      const out = await accept(io, { orderId: payload.orderId, partnerId: user.id });
      ack && ack(out);
    });

    socket.on('disconnect', ()=>{});
  });
  return io;
}

module.exports = { init };
