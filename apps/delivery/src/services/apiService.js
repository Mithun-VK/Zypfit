// src/services/apiService.js
import axios from "axios";

const instance = axios.create({
  baseURL: process.env.API_URL,
  headers: { "Content-Type": "application/json" },
});

instance.setToken = (token) => {
  instance.defaults.headers.common["Authorization"] = `Bearer ${token}`;
};

// Auth & Partner
export const sendOtp = (payload) => instance.post("/auth/send-otp", payload);
export const verifyOtp = (payload) => instance.post("/auth/verify-otp", payload);
export const setPartnerStatus = (partnerId, isOnline) =>
  instance.patch(`/partners/${partnerId}`, { isOnline });
export const fetchPartner = (partnerId) => instance.get(`/partners/${partnerId}`);

// Orders
export const fetchIncomingOrders = () => instance.get("/orders?status=pending");
export const fetchOrderById = (id) => instance.get(`/orders/${id}`);
export const assignOrder = ({ orderId, partnerId, accept }) => {
  if (!accept) return Promise.resolve({ data: { success: true } });
  return instance.patch(`/orders/${orderId}`, { partnerId, status: "assigned" });
};
export const updateOrderStatus = ({ orderId, status }) =>
  instance.patch(`/orders/${orderId}`, { status });
export const fetchOrderHistory = (partnerId) =>
  instance.get(`/orders?partnerId=${partnerId}`);

export default instance;
