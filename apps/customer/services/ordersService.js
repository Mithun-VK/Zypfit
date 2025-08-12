// apps/customer/src/services/orderClient.js
import { io } from "socket.io-client";
import http from "./http";                 // your configured axios instance
import { getSocketURL } from "../config/net";

/** Small util so UI can show the server's message */
export function messageFromAxiosError(err, fallback = "Something went wrong") {
  return (
    err?.response?.data?.error ||
    err?.response?.data?.message ||
    err?.message ||
    fallback
  );
}

/**
 * Quote first, then create — guarantees valid coords + fare and avoids 400s.
 * Accepts either coords (pickup/dropoff) OR addresses (pickupAddress/dropoffAddress).
 *
 * @param {string} customerId
 * @param {{
 *   items: Array<{ id?:string, productId?:string, title?:string, name?:string, qty?:number, price?:number }>,
 *   pickup?: {lat:number,lng:number},
 *   dropoff?: {lat:number,lng:number},
 *   pickupAddress?: string,
 *   dropoffAddress?: string,
 *   payment?: { method:string }
 * }} payload
 * @returns {Promise<{id:string,status:string} & Record<string,any>>}
 */
export async function placeOrder(customerId, payload) {
  // --- validate basics
  if (!customerId) throw new Error("MISSING_CUSTOMER_ID");
  if (!Array.isArray(payload?.items) || payload.items.length === 0) {
    throw new Error("MISSING_ITEMS");
  }

  // --- 1) QUOTE (works with coords OR addresses)
  const { data: quoteRes } = await http.post("/orders/quote", {
    pickup: payload.pickup,
    dropoff: payload.dropoff,
    pickupAddress: payload.pickupAddress,
    dropoffAddress: payload.dropoffAddress,
  });

  // support either { ok:true, data:{...} } or flat {...}
  const quote = quoteRes?.data || quoteRes;
  if (!quote?.pickup || !quote?.dropoff) {
    throw new Error("QUOTE_FAILED");
  }

  // --- 2) CREATE with guaranteed coords + server fare
  const createBody = {
    customerId,
    items: payload.items.map((it) => ({
      productId: it.productId ?? it.id ?? String(Math.random()),
      title: it.title ?? it.name ?? "Item",
      qty: Number(it.qty || 1),
      price: Number(it.price || 0),
    })),
    pickup: quote.pickup,                         // {lat,lng}
    dropoff: quote.dropoff,                       // {lat,lng}
    pickupAddress: payload.pickupAddress || "",
    dropoffAddress: payload.dropoffAddress || "",
    fare: quote.fare,                             // use server fare
    payment: payload.payment ?? { method: "COD" },
    // customerSocketId:  // optional — not required by your backend path
  };

  const { data: createRes } = await http.post("/orders/create", createBody);
  if (createRes?.ok === false) {
    // surface server's reason (matches your backend style)
    throw new Error(createRes?.error || "CREATE_FAILED");
  }

  // normalize: server responds { ok:true, data: { ...order } }
  const order = createRes?.data || createRes;
  if (!order?.id) {
    // extra safety: some servers nest deeper or rename; adjust if you changed backend
    throw new Error("CREATE_RETURNED_NO_ID");
  }

  // Return full order so UI can show details, plus id for navigation
  return { ...order, id: order.id, status: order.status || "pending" };
}

/**
 * Listen to realtime updates for THIS customer.
 * - order:assigned → { orderId, partner }
 * - order:update   → generic future updates (e.g., new status)
 */
export function listenOrderUpdates(
  customerId,
  { onAssigned, onUpdate } = {}
) {
  const socket = io(getSocketURL(), {
    transports: ["websocket"],
    query: { role: "customer", id: customerId },
  });

  const off = () => {
    try {
      socket.removeAllListeners();
      socket.disconnect();
    } catch {}
  };

  socket.on("connect", () =>
    console.log("[customer socket] ✅ connected", socket.id)
  );
  socket.on("disconnect", () =>
    console.log("[customer socket] ❌ disconnected")
  );

  socket.on("order:assigned", (packet) => {
    // normalize to a consistent shape
    const o = {
      id: packet?.orderId || packet?.order?.id,
      status: "assigned",
      partner: packet?.partner || packet?.order?.partner || null,
      partnerId: (packet?.partner || packet?.order?.partner || {}).id,
    };
    onAssigned?.(o);
    onUpdate?.(o);
  });

  socket.on("order:update", (o) => {
    // could be plain order or partial with {id,status}
    const id = o?.id || o?.orderId;
    if (!id) return;
    const merged = { id, ...(o?.order || o) };
    onUpdate?.(merged);
  });

  socket.on("order:expired", ({ orderId }) => {
    if (orderId) onUpdate?.({ id: orderId, status: "expired" });
  });

  socket.on("order:cancelled", ({ orderId, order }) => {
    const id = orderId || order?.id;
    if (id) onUpdate?.({ id, status: "cancelled" });
  });

  return off;
}

/* ---------- OPTIONAL helpers if your backend exposes them ---------- */

export async function cancelOrder(orderId) {
  if (!orderId) throw new Error("MISSING_ORDER_ID");
  const { data } = await http.post(`/orders/${orderId}/cancel`);
  return data;
}

export async function requestReoffer(orderId) {
  if (!orderId) throw new Error("MISSING_ORDER_ID");
  const { data } = await http.post(`/orders/${orderId}/reoffer`);
  return data;
}
