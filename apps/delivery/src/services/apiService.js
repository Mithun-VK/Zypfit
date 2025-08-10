// src/services/apiService.js
import axios from "axios";

const api = axios.create({
  baseURL: process.env.API_URL,           // e.g. http://localhost:4000
  headers: { "Content-Type": "application/json" },
});

// 👉 Keep this for real‐backend JWTs (no‐op against json-server)
api.setToken = (token) => {
  api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
};

// ——————————————
// Partner (Auth + Status)
// ——————————————

/**
 * Send OTP for login/register
 * @param {{ phone:string }} payload
 */
export const sendOtp = (payload) =>
  api.post("/auth/send-otp", payload);

/**
 * Verify OTP & receive partner + token
 * @param {{ phone:string, code:string, name?:string, vehicle?:string }} payload
 */
export const verifyOtp = (payload) =>
  api.post("/auth/verify-otp", payload);

/**
 * Toggle online/offline status
 * @param {string} partnerId
 * @param {boolean} isOnline
 */
export const setPartnerStatus = (partnerId, isOnline) =>
  // json-server uses PATCH to /partners/:id
  api.patch(`/partners/${partnerId}`, { isOnline });

/**
 * Fetch partner by ID (for mock testing)
 * @param {string} partnerId
 */
export const fetchPartner = (partnerId) =>
  api.get(`/partners/${partnerId}`);

// ——————————————
// Orders
// ——————————————

/**
 * Get all pending orders
 */
export const fetchIncomingOrders = () =>
  api.get("/orders?status=pending");

/**
 * Assign or reject an order
 * @param {{ orderId:string, partnerId:string, accept:boolean }} payload
 */
export const assignOrder = ({ orderId, partnerId, accept }) => {
  if (!accept) {
    // In mock: simply return a resolved promise
    return Promise.resolve({ data: { success: true } });
  }
  // In mock: simulate assignment by PATCHing partnerId & status
  return api.patch(`/orders/${orderId}`, {
    partnerId,
    status: "assigned",
  });
};

/**
 * Update order status (pickup, out-for-delivery, delivered)
 * @param {{ orderId:string, status:string }} payload
 */
export const updateOrderStatus = ({ orderId, status }) =>
  api.patch(`/orders/${orderId}`, { status });

/**
 * Fetch history for a partner
 * @param {string} partnerId
 */
export const fetchOrderHistory = (partnerId) =>
  api.get(`/orders?partnerId=${partnerId}`);

// ——————————————
// Exports
// ——————————————

export default {
  sendOtp,
  verifyOtp,
  setPartnerStatus,
  fetchPartner,
  fetchIncomingOrders,
  assignOrder,
  updateOrderStatus,
  fetchOrderHistory,
  setToken: api.setToken,
};
