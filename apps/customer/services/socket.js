// apps/customer/src/services/socket.js
import { io } from 'socket.io-client';
import { Config } from './config';

let ordersSocket;
let feedsSocket;

/**
 * Singleton socket for ORDERS namespace (existing).
 * Server should mount namespace at /orders.
 */
export function getSocket() {
  if (!ordersSocket) {
    ordersSocket = io(`${Config.SOCKET_URL}/orders`, {
      path: Config.SOCKET_PATH,
      transports: ['websocket'],
      autoConnect: true,
    });
    ordersSocket.on('connect', () => console.log('[orders socket] connected', ordersSocket.id));
    ordersSocket.on('disconnect', (r) => console.log('[orders socket] disconnected:', r));
    ordersSocket.on('connect_error', (e) => console.warn('[orders socket] connect_error:', e.message));
  }
  return ordersSocket;
}

/**
 * NEW: Singleton socket for FEEDS (no namespace, or change to '/feed' if your backend uses one).
 * If your backend uses a namespace '/feed', switch url to `${Config.SOCKET_URL}/feed`.
 */
export function getFeedsSocket() {
  if (!feedsSocket) {
    feedsSocket = io(`${Config.SOCKET_URL}`, {
      path: Config.SOCKET_PATH,
      transports: ['websocket'],
      autoConnect: true,
    });
    feedsSocket.on('connect', () => console.log('[feeds socket] connected', feedsSocket.id));
    feedsSocket.on('disconnect', (r) => console.log('[feeds socket] disconnected:', r));
    feedsSocket.on('connect_error', (e) => console.warn('[feeds socket] connect_error:', e.message));
  }
  return feedsSocket;
}

/** Join/leave order rooms (unchanged) */
export function joinOrderRoom(orderId) {
  const s = getSocket();
  s.emit('join', { orderId });
}
export function leaveOrderRoom(orderId) {
  const s = getSocket();
  s.emit('leave', { orderId });
}
