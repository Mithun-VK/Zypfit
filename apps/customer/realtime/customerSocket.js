import { io } from "socket.io-client";
import Constants from "expo-constants";

// --- small helpers to keep URLs consistent ---
function normalize(url) {
  if (!url) return null;
  const t = String(url).trim();
  if (/^https?:\/\//i.test(t)) return t.replace(/\/$/, "");
  return `http://${t.replace(/\/$/, "")}`;
}

const BACKEND =
  normalize(Constants?.expoConfig?.extra?.BACKEND_URL) ||
  normalize(Constants?.manifest?.extra?.BACKEND_URL) ||
  normalize("192.168.1.6:5001"); // ← change to your LAN IP if needed

const RT_URL = `${BACKEND}/rt`;

let customerSocket;

/**
 * Customer realtime socket (singleton).
 * Pass the customer's id the first time; subsequent calls reuse the same socket.
 */
export function getSocket(customerId) {
  if (customerSocket) return customerSocket;

  customerSocket = io(RT_URL, {
    transports: ["websocket"],
    auth: { role: "customer", customerId },
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
  });

  // optional logs
  customerSocket.on("connect", () => console.log("[customer rt] connected:", customerSocket.id));
  customerSocket.on("disconnect", (r) => console.log("[customer rt] disconnected:", r));
  customerSocket.on("connect_error", (e) => console.log("[customer rt] connect_error:", e?.message));

  return customerSocket;
}

// Nice alias if you prefer named clarity elsewhere
export const getCustomerSocket = getSocket;
