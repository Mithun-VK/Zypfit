// customer-app/src/services/ordersService.js
import axios from "axios";
import Constants from "expo-constants";
import { getSocket } from "./socketService";

// Prefer config from app.json -> expo.extra.BACKEND_URL; fallback to local
const BACKEND_URL =
  Constants?.expoConfig?.extra?.BACKEND_URL ||
  Constants?.manifest?.extra?.BACKEND_URL ||
  "http://localhost:5001";

const API = axios.create({ baseURL: BACKEND_URL });

export async function placeOrder(customerId, payload) {
  // payload: { items, pickup, dropoff, fare }
  const { data } = await API.post("/orders/create", { customerId, ...payload });
  return data.order;
}

export function listenOrderUpdates(customerId, { onAssigned, onUpdate }) {
  const s = getSocket(customerId);
  const assignedHandler = (order) => {
    if (order.customerId === customerId) onAssigned?.(order);
  };
  const updateHandler = (order) => {
    if (order.customerId === customerId) onUpdate?.(order);
  };

  s.on("order:assigned", assignedHandler);
  s.on("order:update", updateHandler);

  return () => {
    s.off("order:assigned", assignedHandler);
    s.off("order:update", updateHandler);
  };
}
