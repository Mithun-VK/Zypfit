import { io } from "socket.io-client";
import Constants from "expo-constants";

function normalize(url) {
  if (!url) return null;
  const t = String(url).trim();
  if (/^https?:\/\//i.test(t)) return t.replace(/\/$/, "");
  return `http://${t.replace(/\/$/, "")}`;
}

const BACKEND =
  normalize(Constants?.expoConfig?.extra?.BACKEND_URL) ||
  normalize(Constants?.manifest?.extra?.BACKEND_URL) ||
  normalize("192.168.1.6:5001"); // <-- change to your LAN IP if needed

const RT_URL = `${BACKEND}/rt`;

let feedsSocket; // singleton

export function getFeedsSocket() {
  if (feedsSocket) return feedsSocket;
  feedsSocket = io(RT_URL, {
    transports: ["websocket"],
    auth: { role: "customer" },
  });
  return feedsSocket;
}

// also export default for safety against mismatched imports
export default getFeedsSocket;
