// apps/customer/src/services/api.js
import axios from "axios";
import Constants from "expo-constants";

function deriveUrl() {
  const extra = Constants?.expoConfig?.extra || Constants?.manifest?.extra;
  if (extra?.BACKEND_URL) return extra.BACKEND_URL;

  // Derive from Metro host (works in Expo Go): e.g. "192.168.1.6:8081"
  const hostUri = Constants?.expoConfig?.hostUri || Constants?.manifest?.hostUri;
  if (hostUri && hostUri.includes(":")) {
    const ip = hostUri.split(":")[0];
    return `http://${ip}:5001`;
  }

  // Fallback: replace with your PC LAN IP if needed
  return "http://192.168.1.6:5001";
}

export const BACKEND_URL = deriveUrl();

export const api = axios.create({
  baseURL: BACKEND_URL,
  timeout: 10000,
});

// Debug logs so you can see the exact URL
api.interceptors.request.use((cfg) => {
  const full = `${cfg.baseURL?.replace(/\/$/, "")}${cfg.url}`;
  console.log("[API] →", cfg.method?.toUpperCase(), full);
  return cfg;
});
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err?.config
      ? `${err.config.baseURL?.replace(/\/$/, "")}${err.config.url}`
      : "(no url)";
    console.warn("[API] ✖", err?.code || err?.message, "for", url);
    throw err;
  }
);

// Simple helpers
export const get = (url, config) => api.get(url, config);
export const post = (url, data, config) => api.post(url, data, config);
export const patch = (url, data, config) => api.patch(url, data, config);

export default api;
