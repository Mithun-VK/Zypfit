// services/socketService.js
import { io } from "socket.io-client";
import { AppState, Platform } from "react-native";
import { getApiBaseURL } from "../config/net";

export const BACKEND_URL = getApiBaseURL();

const RT_URL = `${BACKEND_URL.replace(/\/+$/, "")}/rt`;

let socket;
let appStateSub = null;

export function getSocket(customerId) {
  if (socket?.connected || socket?.connecting) return socket;

  socket = io(RT_URL, {
    transports: ["websocket"], // RN: skip long-polling
    autoConnect: true,
    forceNew: false,
    withCredentials: false,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5000,
    randomizationFactor: 0.5,
    timeout: 20000,
    auth: { customerId: String(customerId || "") },
    extraHeaders: {
      "X-Client": "customer-app",
      "X-Platform": Platform.OS,
    },
  });

  socket.on("connect", () => {
    console.log("[customer rt] ✅ connected", socket.id);
  });

  socket.io.on("reconnect_attempt", (n) => {
    console.log("[customer rt] reconnect_attempt", n);
  });

  socket.on("connect_error", (err) => {
    console.log("[customer rt] connect_error:", err?.message || err);
  });

  socket.on("disconnect", (reason) => {
    console.log("[customer rt] disconnected:", reason);
  });

  // App state management
  if (!appStateSub) {
    appStateSub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        if (!socket.connected && !socket.connecting) {
          console.log("[customer rt] app active → connect()");
          socket.connect();
        }
      } else if (state === "background") {
        socket.volatile.emit("client:state", { state: "background" });
      }
    });
  }

  return socket;
}

export function closeSocket() {
  if (appStateSub) {
    try { appStateSub.remove?.(); } catch {}
    appStateSub = null;
  }
  if (socket) {
    try {
      socket.removeAllListeners();
      socket.disconnect();
    } catch {}
  }
  socket = null;
}

export function on(event, handler) {
  if (!socket) return;
  socket.on(event, handler);
}

export function off(event, handler) {
  if (!socket) return;
  socket.off(event, handler);
}
