// apps/customer/src/config/net.js
import { Platform } from "react-native";

let Constants;
try {
  Constants = require("expo-constants").default;
} catch {
  Constants = {};
}

// ---- Configurable fallbacks (edit to your LAN if needed) ----
const FALLBACK_LAN_IP =
  process.env.EXPO_PUBLIC_LAN_IP || "172.20.10.5"; // <- your known LAN
const DEFAULT_PORT = process.env.EXPO_PUBLIC_API_PORT || "5001";

// Optional explicit full URL override (must NOT be localhost)
const ENV_API_URL = process.env.EXPO_PUBLIC_API_URL || "";

function isLocalHost(host) {
  if (!host) return true;
  const h = host.toLowerCase();
  return (
    h === "localhost" ||
    h.startsWith("127.") ||
    h === "[::1]" ||
    h.endsWith(".local")
  );
}

function hostFromExpo() {
  // Examples: "192.168.1.6:19000", "172.20.10.5:8081"
  const hostUri =
    Constants?.expoConfig?.hostUri ||
    Constants?.manifest2?.extra?.expoClient?.hostUri ||
    Constants?.manifest?.debuggerHost ||
    "";
  const host = hostUri.split(":")[0];
  return host || null;
}

/** Always return a LAN http://<ip>:<port> (never localhost) */
export function getApiBaseURL() {
  // 1) ENV explicit URL (only if not localhost)
  if (ENV_API_URL) {
    try {
      const url = new URL(/^https?:\/\//i.test(ENV_API_URL) ? ENV_API_URL : `http://${ENV_API_URL}`);
      if (!isLocalHost(url.hostname)) {
        return url.origin; // keep its port if provided
      }
    } catch {}
  }

  // 2) Try Expo host
  const expoHost = hostFromExpo();
  if (expoHost && !isLocalHost(expoHost)) {
    return `http://${expoHost}:${DEFAULT_PORT}`;
  }

  // 3) Final: use your known LAN IP (never localhost)
  return `http://${FALLBACK_LAN_IP}:${DEFAULT_PORT}`;
}

export function getSocketURL() {
  const base = getApiBaseURL().replace(/\/+$/, "");
  return `${base}/rt`;
}

// Convenience constant for imports that expect BACKEND_URL
export const BACKEND_URL = getApiBaseURL();
