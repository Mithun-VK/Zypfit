import { io } from 'socket.io-client';

const SOCKET_URL =
  process.env.EXPO_PUBLIC_SOCKET_URL ||
  'http://192.168.1.6:5001/rt'; // fallback

let socket;

export function getSocket(customerId) {
  if (socket?.connected) return socket;
  socket = io(SOCKET_URL, {
    transports: ['websocket'],
    query: { role: 'customer', id: customerId || '' },
  });
  socket.on('connect', () => {
    console.log('[customer socket] ✅ connected', socket.id);
  });
  socket.on('disconnect', () => {
    console.log('[customer socket] ❌ disconnected');
  });
  return socket;
}
