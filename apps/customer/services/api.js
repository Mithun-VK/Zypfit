// apps/customer/src/services/api.js
import axios from "axios";
import { getApiBaseURL } from "../config/net";

export const BACKEND_URL = getApiBaseURL();

console.log("⛓ API baseURL is", BACKEND_URL);

export const api = axios.create({
  baseURL: BACKEND_URL.replace(/\/+$/, ""),
  timeout: 15000,
});

// ---- Observability + resilient GET retries ----
const RETRYABLE_CODES = new Set(["ECONNABORTED", "ETIMEDOUT", "ERR_NETWORK"]);
const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

api.interceptors.request.use((cfg) => {
  cfg.metadata = { t0: Date.now(), retry: cfg.metadata?.retry || 0 };
  const full = `${cfg.baseURL}${cfg.url}`;
  console.log("[API] →", (cfg.method || "GET").toUpperCase(), full, JSON.stringify(cfg.params ?? {}));
  return cfg;
});

api.interceptors.response.use(
  (res) => {
    const ms = Date.now() - (res.config.metadata?.t0 || Date.now());
    if (ms > 1000) console.log(`[API] ← ${res.config.url} ${res.status} in ${ms}ms`);
    return res;
  },
  async (err) => {
    const cfg = err.config || {};
    const url = `${cfg.baseURL ?? ""}${cfg.url ?? ""}`;
    const code = err.code || "";
    const status = err.response?.status;
    const method = (cfg.method || "get").toUpperCase();
    const isIdempotent = method === "GET" || method === "HEAD";

    cfg.metadata = cfg.metadata || {};
    cfg.metadata.retry = cfg.metadata.retry || 0;

    const shouldRetry =
      isIdempotent &&
      cfg.metadata.retry < 3 &&
      (RETRYABLE_CODES.has(code) || (status && RETRYABLE_STATUS.has(status)));

    if (shouldRetry) {
      cfg.metadata.retry += 1;
      const backoff = 300 * Math.pow(2, cfg.metadata.retry - 1); // 300, 600, 1200
      console.warn(`[API] ↻ retry ${cfg.metadata.retry} in ${backoff}ms →`, url, code || status || "error");
      await new Promise((r) => setTimeout(r, backoff));
      return api(cfg);
    }

    const ms = Date.now() - (cfg.metadata?.t0 || Date.now());
    const tag = code === "ECONNABORTED" ? "⏱ timeout" : "✖ error";
    console.warn(`[API] ${tag} →`, url, "|", code || err.message, status ? `(status ${status})` : "", `(${ms}ms)`);
    throw err;
  }
);

// Simple helpers
export const get = (url, config) => api.get(url, config);
export const post = (url, data, config) => api.post(url, data, config);
export const patch = (url, data, config) => api.patch(url, data, config);

export default api;
