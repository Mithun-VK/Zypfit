import { io } from "socket.io-client";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { BACKEND_URL } from "../services/api";

// ---------- URL resolve (reuse BACKEND_URL when available) ----------
function normalize(url) {
  const t = String(url || "").trim();
  if (!t) return null;
  if (/^https?:\/\//i.test(t)) return t.replace(/\/$/, "");
  return `http://${t.replace(/\/$/, "")}`;
}

function deriveRtUrl() {
  // Prefer the same base as REST
  if (BACKEND_URL) return `${BACKEND_URL.replace(/\/$/, "")}/rt`;

  // Fallbacks (parity with services/api)
  const extra =
    Constants?.expoConfig?.extra ||
    Constants?.manifest?.extra ||
    {};
  if (extra.BACKEND_URL) return `${normalize(extra.BACKEND_URL)}/rt`;

  const hostUri =
    Constants?.expoConfig?.hostUri ||
    Constants?.manifest?.hostUri ||
    "";
  if (hostUri && hostUri.includes(":")) {
    const ip = hostUri.split(":")[0];
    return `http://${ip}:5001/rt`;
  }

  if (Platform.OS === "android") return "http://10.0.2.2:5001/rt";
  if (Platform.OS === "ios") return "http://127.0.0.1:5001/rt";
  return "http://192.168.1.6:5001/rt";
}

const RT_URL = deriveRtUrl();

let socketSingleton = null;
let heartbeatTimer = null;

// Promise for first connect
let onConnectResolver;
let onConnectPromise = new Promise((res) => (onConnectResolver = res));

export function getFeedsSocket(opts = {}) {
  if (socketSingleton) return socketSingleton;

  const auth = { role: opts.role || "customer" };
  if (opts.token) auth.token = opts.token;

  const s = io(RT_URL, {
    transports: ["websocket"],
    forceNew: false,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5000,
    timeout: 10000,
    auth,
  });

  s.on("connect", () => {
    if (__DEV__) console.log("[socket] ✅ connected", s.id);
    onConnectResolver?.(true);

    clearInterval(heartbeatTimer);
    heartbeatTimer = setInterval(() => {
      safeEmit(s, "feed:ping", { t: Date.now() });
    }, 25000);

    if (Array.isArray(opts.rooms) && opts.rooms.length) {
      safeEmit(s, "room:join", { rooms: opts.rooms });
    }
  });

  s.on("disconnect", (reason) => {
    if (__DEV__) console.warn("[socket] ⛔ disconnect:", reason);
    clearInterval(heartbeatTimer);
  });

  s.on("connect_error", (err) => {
    if (__DEV__) console.warn("[socket] ⚠ connect_error:", err?.message || err);
  });

  socketSingleton = s;
  return socketSingleton;
}

export async function waitForConnect(timeoutMs = 6000) {
  if (socketSingleton?.connected) return true;
  let timer;
  try {
    const result = await Promise.race([
      onConnectPromise,
      new Promise((res) => (timer = setTimeout(() => res(false), timeoutMs))),
    ]);
    return !!result;
  } finally {
    clearTimeout(timer);
    if (!socketSingleton?.connected) {
      onConnectPromise = new Promise((res) => (onConnectResolver = res));
    }
  }
}

export function emitWithAck(event, payload, timeoutMs = 4000) {
  const s = socketSingleton;
  if (!s) return Promise.reject(new Error("socket not initialized"));

  return new Promise((resolve, reject) => {
    let timer = setTimeout(() => {
      timer = null;
      reject(new Error(`Ack timeout for ${event}`));
    }, Math.max(500, timeoutMs));

    try {
      s.timeout(timeoutMs).emit(event, payload, (err, res) => {
        if (timer) clearTimeout(timer);
        if (err) return reject(err instanceof Error ? err : new Error(String(err)));
        resolve(res);
      });
    } catch (e) {
      if (timer) clearTimeout(timer);
      reject(e);
    }
  });
}

export function updateSocketAuth({ token, role } = {}) {
  const s = socketSingleton;
  if (!s) return;
  s.auth = { ...(s.auth || {}), ...(role ? { role } : {}), ...(token ? { token } : {}) };
  try {
    s.disconnect().connect();
  } catch {}
}

export function closeFeedsSocket() {
  try {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
    socketSingleton?.removeAllListeners?.();
    socketSingleton?.disconnect?.();
  } catch {}
  socketSingleton = null;
  onConnectPromise = new Promise((res) => (onConnectResolver = res));
}

function safeEmit(s, event, payload) {
  try {
    if (s && s.connected) s.emit(event, payload);
  } catch {}
}

// Also provide default for legacy imports
export default getFeedsSocket;
