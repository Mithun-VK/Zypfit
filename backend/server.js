// server.js — adaptive bind + realtime dispatch + presence + wishlist + feed + products + uploads (Cloud-ready)

import express from "express";
import http from "http";
import cors from "cors";
import { Server } from "socket.io";
import os from "os";
import fs from "fs";
import path from "path";
import multer from "multer";
import process from "process";
import fetch from "node-fetch"; // On Node 18+, you can remove this and use global fetch

const app = express();

/* -------------------- Config -------------------- */
const ENV = process.env.NODE_ENV || "development";
const PORT = Number(process.env.PORT || 5001);

// CORS domain(s): comma-separated list, e.g. "https://zypfit.in,https://store.zypfit.in"
const CORS_ORIGIN = process.env.CORS_ORIGIN || "*";

const CFG = {
  DISPATCH: {
    FANOUT: Number(process.env.DISPATCH_FANOUT || 3),
    MAX_ROUNDS: Number(process.env.DISPATCH_MAX_ROUNDS || 4),
    ACCEPT_WINDOW_SEC: Number(process.env.DISPATCH_ACCEPT_WINDOW_SEC || 15),
    MAX_DISTANCE_KM: Number(process.env.DISPATCH_MAX_DISTANCE_KM || 12),
    MAX_IDLE_SEC: Number(process.env.DISPATCH_MAX_IDLE_SEC || 60),
    MAX_LOAD: Number(process.env.DISPATCH_MAX_LOAD || 2),
  },
  QUOTE: {
    BASE_FARE: Number(process.env.QUOTE_BASE_FARE || 39),
    PER_KM: Number(process.env.QUOTE_PER_KM || 9),
    MIN_FARE: Number(process.env.QUOTE_MIN_FARE || 59),
  },
  SNAPSHOT_FILE: process.env.SNAPSHOT_FILE || "./snapshot.json",
  GCS_BUCKET: process.env.GCS_BUCKET || "", // ← when set, uploads use Google Cloud Storage
};

/* -------------------- Core middleware -------------------- */
// behind Cloud Run/GAE load balancer: trust proxy for correct req.ip / req.secure
app.set("trust proxy", 1);

app.use(
  cors({
    origin: (origin, cb) => {
      if (CORS_ORIGIN === "*") return cb(null, true);
      const allowed = CORS_ORIGIN.split(",").map((s) => s.trim());
      if (!origin || allowed.includes(origin)) return cb(null, true);
      return cb(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "x-customer-id",
      "x-request-id",
      "If-None-Match",
      "If-Modified-Since",
    ],
  })
);
app.options("*", cors());

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.disable("x-powered-by");

// Request id + logger
app.use((req, _res, next) => {
  if (req.method !== "GET") {
    console.log(`[api] ${req.method} ${req.path}`, JSON.stringify(req.body || {}));
  } else {
    console.log(`[api] ${req.method} ${req.path}`, JSON.stringify(req.query || {}));
  }
  req.reqId =
    req.headers["x-request-id"] ||
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  if (ENV !== "test") {
    console.log(`[${new Date().toISOString()}] ${req.reqId} ${req.method} ${req.url}`);
  }
  next();
});

/* -------------------- Uploads: GCS (prod) or local (dev) -------------------- */
// Local static (dev fallback). On Cloud Run, local FS is ephemeral—use GCS in prod.
const UPLOAD_DIR = path.join(process.cwd(), "uploads");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
app.use("/uploads", express.static(UPLOAD_DIR));

let upload; // multer instance
let uploadHandler; // helper to resolve dest URL (GCS or local)

/** If CFG.GCS_BUCKET present, stream to GCS; else write to local disk. */
if (CFG.GCS_BUCKET) {
  // Lazy-load GCS only when enabled
  let Storage = null;
  try {
    ({ Storage } = await import("@google-cloud/storage"));
  } catch (e) {
    console.warn("[GCS] @google-cloud/storage not installed; falling back to local uploads.", e?.message);
  }

  if (Storage) {
    const storage = new Storage(); // uses ADC on Cloud Run/GAE
    const bucket = storage.bucket(CFG.GCS_BUCKET);
    console.log(`[GCS] Using bucket: ${CFG.GCS_BUCKET}`);

    // memory storage to stream into GCS
    upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } }); // 10MB

    uploadHandler = async (file) => {
      const safeName = `prod_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2)}${path.extname(file?.originalname || ".bin")}`.replace(/[^\w.\-]/g, "_");
      const blob = bucket.file(safeName);
      await new Promise((resolve, reject) => {
        const stream = blob.createWriteStream({
          resumable: false,
          metadata: { contentType: file.mimetype || "application/octet-stream" },
        });
        stream.on("error", reject);
        stream.on("finish", resolve);
        stream.end(file.buffer);
      });
      // You can generate Signed URLs if bucket is private; this is public URL form
      const url = `https://storage.googleapis.com/${CFG.GCS_BUCKET}/${encodeURIComponent(safeName)}`;
      return { url, provider: "gcs", key: safeName };
    };
  }
}

// Fallback: local disk storage (dev)
if (!upload) {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) =>
      cb(
        null,
        `prod_${Date.now()}_${Math.random().toString(36).slice(2)}${path.extname(
          file?.originalname || ".jpg"
        )}`
      ),
  });
  upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } }); // 5MB
  uploadHandler = async (file, filenameFromDisk) => {
    const filename = filenameFromDisk || file?.filename;
    return { url: `/uploads/${filename}`, provider: "local", key: filename };
  };
}

/* -------------------- Rate limiter (path-aware) -------------------- */
const RATE_BYPASS = process.env.RATE_BYPASS === "1" || false;
const RATE_TRUST_PROXY = process.env.RATE_TRUST_PROXY === "1" || false;
if (RATE_TRUST_PROXY) app.set("trust proxy", true);

const RATE_CFG = {
  global: { capacity: Number(process.env.RATE_GLOBAL_CAPACITY || 120), refillPerSec: Number(process.env.RATE_GLOBAL_REFILL || 3) },
  perPath: { "/feed": { capacity: Number(process.env.RATE_FEED_CAPACITY || 300), refillPerSec: Number(process.env.RATE_FEED_REFILL || 30) } },
  exempt: [/^\/admin/, /^\/partners\/heartbeat$/, /^\/rt/, /^\/$/, /^\/healthz$/, /^\/readyz$/, /^\/uploads/],
};

const RATE_BUCKETS = new Map();
function rateLimiter(req, res, next) {
  if (RATE_BYPASS) return next();
  if (req.method === "OPTIONS") return next();
  if (RATE_CFG.exempt.some((re) => re.test(req.path))) return next();

  const ip =
    req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() ||
    req.ip ||
    req.socket.remoteAddress ||
    "ip";
  const pCfg = RATE_CFG.perPath[req.path];
  const cfg = pCfg || RATE_CFG.global;
  const key = `${ip}|${pCfg ? req.path : "*"}`;
  const now = Date.now();
  const state = RATE_BUCKETS.get(key) || { tokens: cfg.capacity, ts: now };
  const elapsedSec = (now - state.ts) / 1000;
  let tokens = Math.min(cfg.capacity, state.tokens + elapsedSec * cfg.refillPerSec);

  if (tokens < 1) {
    const resetSec = Math.max(1, Math.ceil((1 - tokens) / cfg.refillPerSec));
    res.setHeader("Retry-After", String(resetSec));
    res.setHeader("X-RateLimit-Limit", String(cfg.capacity));
    res.setHeader("X-RateLimit-Remaining", "0");
    res.setHeader("X-RateLimit-Reset", String(resetSec));
    return res.status(429).json({ error: "rate_limited", path: req.path, reqId: req.reqId, resetSec });
  }
  tokens -= 1;
  RATE_BUCKETS.set(key, { tokens, ts: now });
  res.setHeader("X-RateLimit-Limit", String(cfg.capacity));
  res.setHeader("X-RateLimit-Remaining", String(Math.floor(tokens)));
  res.setHeader("X-RateLimit-Reset", "0");
  next();
}
app.use(rateLimiter);

/* -------------------- Server + Socket.IO -------------------- */
const server = http.createServer(app);
const io = new Server(server, {
  path: "/rt/socket.io", // explicit path plays well behind proxies
  cors: { origin: CORS_ORIGIN === "*" ? "*" : CORS_ORIGIN.split(",").map(s => s.trim()), methods: ["GET", "POST"], credentials: true },
  transports: ["websocket", "polling"],
});
app.set("io", io);

// Tune keep-alive to avoid LB timeouts (Cloud Run)
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;

/* -------------------- In-memory data -------------------- */
const onlinePartners = new Map(); // partnerId -> socket.id
const partners = new Map();       // partnerId -> info
const orders = new Map();         // orderId   -> order
const inviteTimers = new Map();   // orderId   -> timeout
const orderDispatchState = new Map();
const metrics = { ordersCreated: 0, assigned: 0, cancelled: 0, delivered: 0, noDriver: 0, invitesSent: 0 };

function ordersStore() {
  global._orders = global._orders || new Map();
  return global._orders;
}
function partnersStore() {
  global._partners = global._partners || new Map();
  return global._partners;
}
function metricsStore() {
  global._metrics = global._metrics || { delivered: 0, cancelled: 0 };
  return global._metrics;
}

/* -------------------- FEED demo -------------------- */
let FEED = [];
let FEED_VERSION = Date.now();
const CATEGORIES = ["Men", "Women", "Kids", "Accessories", "Footwear"];
function seedFeed() {
  const imageMap = {
    Shirt: "https://images.unsplash.com/photo-1520974735194-8baf0b1a8d1c",
    Tee: "https://images.unsplash.com/photo-1593032457862-f9b69e399f41",
    Hoodie: "https://images.unsplash.com/photo-1602810313231-f62b13d6f9e8",
    Sneakers: "https://images.unsplash.com/photo-1589187155474-0b926ab3bb16",
    Heels: "https://images.unsplash.com/photo-1593032543504-8e8d0b743869",
    Sandals: "https://images.unsplash.com/photo-1622461258022-6be9f54c1a8a",
    Kurta: "https://images.unsplash.com/photo-1600093463596-9a8e8f65bb85",
    Saree: "https://images.unsplash.com/photo-1617196030907-d1f04baf0da0",
    Jeans: "https://images.unsplash.com/photo-1552374196-c4e7ffc6e126",
    Jacket: "https://images.unsplash.com/photo-1584916201218-dc2549f1e1a1",
    Coat: "https://images.unsplash.com/photo-1573496529574-be85d6a60704",
    Polo: "https://images.unsplash.com/photo-1520974692519-77ddcc6e4c64",
    Cap: "https://images.unsplash.com/photo-1581349481462-dcde9d4a5a2c",
    Watch: "https://images.unsplash.com/photo-1503389152951-9f343605f61e",
    Sunglasses: "https://images.unsplash.com/photo-1503342394128-c104d54dba01",
    Backpack: "https://images.unsplash.com/photo-1596464716121-85d0247b8b0e",
    Dress: "https://images.unsplash.com/photo-1541099649105-f69ad21f3246",
    Shorts: "https://images.unsplash.com/photo-1595909304038-cf4a27f5d0d3",
    "Track Pants": "https://images.unsplash.com/photo-1602810312839-9630b095d3a1",
    Leggings: "https://images.unsplash.com/photo-1602810313250-bd4a0733c7d4",
  };

  const base = [
    { title: "Classic White Tee", price: 399, category: "Men", image: imageMap["Tee"] },
    { title: "Oversized Hoodie", price: 1299, category: "Women", image: imageMap["Hoodie"] },
    { title: "Denim Jacket", price: 1899, category: "Men", image: imageMap["Jacket"] },
    { title: "Floral Dress", price: 1599, category: "Women", image: imageMap["Dress"] },
    { title: "Running Shoes", price: 2199, category: "Footwear", image: imageMap["Sneakers"] },
    { title: "Kids Graphic Tee", price: 349, category: "Kids", image: imageMap["Tee"] },
    { title: "Leather Belt", price: 499, category: "Accessories", image: "https://images.unsplash.com/photo-1600185365926-3a9d1b1c4d0b" },
    { title: "Slim Fit Jeans", price: 1499, category: "Men", image: imageMap["Jeans"] },
    { title: "Athleisure Leggings", price: 999, category: "Women", image: imageMap["Leggings"] },
    { title: "Sports Cap", price: 299, category: "Accessories", image: imageMap["Cap"] },
  ];

  FEED = base.concat(
    Array.from({ length: 120 }, (_, i) => ({
      title: `Premium Tee #${i + 11}`,
      price: 399 + (i % 5) * 50,
      category: ["Men", "Women", "Kids", "Footwear", "Accessories"][i % 5],
      image: imageMap["Tee"],
    }))
  ).map((item, idx) => ({
    id: `prod_${idx + 1}`,
    sku: `SKU${1000 + idx}`,
    title: item.title,
    price: item.price,
    mrp: Math.round(item.price * 1.2),
    category: item.category,
    rating: Number((4 + Math.random() * 1).toFixed(1)),
    stock: 10 + Math.floor(Math.random() * 30),
    likes: Math.floor(Math.random() * 50),
    image: item.image || `https://picsum.photos/seed/zypfit_${idx}/640/640`,
    createdAt: new Date(Date.now() - idx * 3600_000).toISOString(),
    updatedAt: new Date().toISOString(),
  }));
  FEED_VERSION = Date.now();
}
seedFeed();

/* -------------------- Utils -------------------- */
const nowISO = () => new Date().toISOString();
const toMs = (s) => s * 1000;
const DEMO_DEFAULT_CUSTOMER = process.env.DEMO_DEFAULT_CUSTOMER || "demo_cust_1";
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const VALID_NEXT = {
  pending:     ["assigned", "picked", "cancelled"],
  inviting:    ["assigned", "picked", "cancelled"],
  assigned:    ["picked", "cancelled"],
  picked:      ["on_the_way", "delivered", "cancelled"],
  on_the_way:  ["delivered", "cancelled"],
  delivered:   [],
  cancelled:   [],
};
function getCustomerId(req) {
  return req.params.customerId || req.query.customerId || req.header("x-customer-id") || DEMO_DEFAULT_CUSTOMER;
}
function haversineKm(a, b) {
  if (!a || !b || a.lat == null || a.lng == null || b.lat == null || b.lng == null) return Infinity;
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lng - a.lng) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
function coerceStatus(s) {
  const v = String(s || "").toLowerCase();
  if (v.includes("assign") || v.includes("accept")) return "assigned";
  if (v.includes("inviting")) return "inviting";
  if (v.includes("pick"))   return "picked";
  if (v.includes("way"))    return "on_the_way";
  if (v.includes("deliver"))return "delivered";
  if (v.includes("cancel")) return "cancelled";
  if (v === "pending")      return "pending";
  return v;
}
function canAdvance(from, to) {
  const f = coerceStatus(from);
  const t = coerceStatus(to);
  if (f === t) return true;
  const next = VALID_NEXT[f] || [];
  return next.includes(t);
}
function coerceNumber(n, fallback = 0) {
  const x = Number(n);
  return Number.isFinite(x) ? x : fallback;
}
function normalizeCategory(cat) {
  const c = String(cat || "").trim();
  return c || "General";
}
function ensureCategory(cat) {
  const c = normalizeCategory(cat);
  const categories = CATEGORIES;
  if (!categories.includes(c)) categories.push(c);
  return c;
}

/* ====== Geocoder (Google → fallback) ====== */
const CITY_CENTERS = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Bangalore: { lat: 12.9716, lng: 77.5946 },
  Chennai:   { lat: 13.0827, lng: 80.2707 },
  Hyderabad: { lat: 17.3850, lng: 78.4867 },
  Mumbai:    { lat: 19.0760, lng: 72.8777 },
  Delhi:     { lat: 28.6139, lng: 77.2090 },
};
function hashAngle(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return (h % 360) * (Math.PI / 180);
}
function offsetKm({ lat, lng }, km, thetaRad) {
  const dLat = (km / 111.32) * Math.cos(thetaRad);
  const dLng = (km / (111.32 * Math.cos((lat * Math.PI) / 180))) * Math.sin(thetaRad);
  return { lat: lat + dLat, lng: lng + dLng };
}
async function geocodeString(input, label = "point") {
  if (input && typeof input === "object" && Number.isFinite(input.lat) && Number.isFinite(input.lng)) {
    const addr = input.address || input.label || label;
    return { lat: Number(input.lat), lng: Number(input.lng), address: String(addr || label) };
  }
  const raw = String(input || "").trim();
  if (!raw) throw Object.assign(new Error(`${label}_address_required`), { code: "addr_required" });

  const key = raw.toLowerCase();
  let city = "Bengaluru";
  if (key.includes("chennai")) city = "Chennai";
  else if (key.includes("hyderabad")) city = "Hyderabad";
  else if (key.includes("mumbai")) city = "Mumbai";
  else if (key.includes("delhi")) city = "Delhi";
  else if (key.includes("bengaluru") || key.includes("bangalore")) city = "Bengaluru";

  const center = CITY_CENTERS[city] || CITY_CENTERS.Bengaluru;
  const a = hashAngle(raw);
  const radiusKm = 0.25 + Math.abs(Math.sin(a)) * 2.25;
  const { lat, lng } = offsetKm(center, radiusKm, a);
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), address: raw };
}
async function ensurePoint(address, label = "location") {
  if (address && typeof address === "object" && Number.isFinite(address.lat) && Number.isFinite(address.lng)) {
    return { lat: Number(address.lat), lng: Number(address.lng), address: address.address || label };
  }
  const addr = String(address || "").trim();
  if (!addr) throw Object.assign(new Error(`${label}_address_required`), { code: "addr_required" });

  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) return geocodeString(addr, label);

  try {
    const encodedAddress = encodeURIComponent(addr);
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodedAddress}&key=${apiKey}`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`http_${resp.status}`);
    const data = await resp.json();
    if (data.status !== "OK" || !data.results?.length) throw new Error(`status_${data.status}`);
    const loc = data.results[0].geometry.location;
    return { lat: loc.lat, lng: loc.lng, address: addr };
  } catch (_e) {
    return geocodeString(addr, label);
  }
}

/* -------------------- Dispatch helpers, sockets, routes -------------------- */
/*  ——— Everything from here down is unchanged from your current logic
     EXCEPT: places that saved req.file to disk now call uploadHandler(...) to
     get the final URL (GCS or local). ———
*/

function getEligiblePartners(pickup, opts = {}) {
  const { maxLoad = CFG.DISPATCH.MAX_LOAD, maxIdleSec = CFG.DISPATCH.MAX_IDLE_SEC, maxDistanceKm = CFG.DISPATCH.MAX_DISTANCE_KM } = opts;
  const list = [];
  const cutoff = Date.now() - toMs(maxIdleSec);
  partners.forEach((p) => {
    const idleOk = p.lastSeen && new Date(p.lastSeen).getTime() >= cutoff;
    const capacityOk = (p.load ?? 0) < (p.capacity ?? maxLoad);
    const statusOk = p.status === "online";
    const dist = haversineKm(p.coords, pickup);
    const distanceOk = isFinite(dist) && dist <= maxDistanceKm;
    if (idleOk && capacityOk && statusOk && distanceOk) {
      list.push({ id: p.id, distKm: dist, load: p.load ?? 0 });
    }
  });
  list.sort((a, b) => a.distKm - b.distKm || a.load - b.load);
  return list.map((x) => x.id);
}

const DISPATCH_CFG = {
  fanout: CFG.DISPATCH.FANOUT,
  maxRounds: CFG.DISPATCH.MAX_ROUNDS,
  acceptWindowSec: CFG.DISPATCH.ACCEPT_WINDOW_SEC,
};

const ns = io.of("/rt");
const roomCustomer = (id) => `cust:${id}`;
const roomPartner  = (id) => `part:${id}`;
const roomOrder    = (id) => `ord:${id}`;

const store       = () => orders;
const partnersMap = () => partners;

function emitToPartner(partnerId, event, payload) {
  const pid = String(partnerId);
  const sockId = onlinePartners.get(pid) || partners.get(pid)?.socketId;
  if (sockId) ns.to(sockId).emit(event, payload);
}
function broadcastOrderUpdate(o) {
  ns.to(roomOrder(o.id)).emit("order:update", { order: o });
  if (o.customerId) ns.to(roomCustomer(o.customerId)).emit("order:update", { order: o });
  if (o.partnerId)  emitToPartner(o.partnerId, "order:update", { order: o });
}
function assignOrder(orderId, partnerId) {
  const o = store().get(orderId);
  if (!o) return { ok: false, error: "not_found" };
  if (o.status === "assigned" && o.partnerId) {
    return { ok: false, error: "already_assigned", partnerId: o.partnerId };
  }
  o.partnerId = String(partnerId);
  o.partner   = { id: o.partnerId, ...(partners.get(o.partnerId)?.meta || {}) };
  o.status    = "assigned";
  o.assignedAt = nowISO();
  o.updatedAt  = o.assignedAt;
  store().set(orderId, o);

  const p = partners.get(o.partnerId);
  if (p) { p.load = (p.load ?? 0) + 1; partners.set(o.partnerId, p); }

  const packet = { orderId: o.id, order: o, partner: o.partner };
  ns.to(roomOrder(o.id)).emit("order:assigned", packet);
  if (o.customerId) ns.to(roomCustomer(o.customerId)).emit("order:assigned", packet);
  emitToPartner(o.partnerId, "order:assigned", packet);

  clearInviteTimer(orderId);
  orderDispatchState.delete(orderId);

  metrics.assigned += 1;
  return { ok: true, order: o };
}
async function createAndDispatchOrder(order) {
  const offered = [];
  for (const pid of onlinePartners.keys()) {
    emitToPartner(pid, "order:invite", { order });
    offered.push(pid);
    metrics.invitesSent += 1;
  }
  order.offeredPartners = offered;
  store().set(order.id, order);
  ns.to(roomOrder(order.id)).emit("order:update", { order });
}
function clearInviteTimer(orderId) {
  const t = inviteTimers.get(orderId);
  if (t) clearTimeout(t);
  inviteTimers.delete(orderId);
}
function scheduleInviteTimeout(orderId, ms, cb) {
  clearInviteTimer(orderId);
  inviteTimers.set(orderId, setTimeout(cb, ms));
}
function dispatchOrder(orderId) {
  const o = orders.get(orderId);
  if (!o) return;

  if (!orderDispatchState.has(orderId)) {
    const candidates = getEligiblePartners(o.pickup);
    orderDispatchState.set(orderId, {
      round: 0,
      invited: new Set(),
      candidates,
      fanout: DISPATCH_CFG.fanout,
    });
    o.status = "inviting";
    o.invitedAt = nowISO();
    orders.set(orderId, o);
  }
  const st = orderDispatchState.get(orderId);

  if (st.round >= DISPATCH_CFG.maxRounds) {
    o.status = "no_driver";
    o.closedAt = nowISO();
    orders.set(orderId, o);
    clearInviteTimer(orderId);
    metrics.noDriver += 1;
    broadcastOrderUpdate(o);
    return;
  }

  const pending = st.candidates.filter((id) => !st.invited.has(id));
  const batch = pending.slice(0, st.fanout);
  if (!batch.length) {
    st.round += 1;
    orderDispatchState.set(orderId, st);
    scheduleInviteTimeout(orderId, toMs(DISPATCH_CFG.acceptWindowSec), () => dispatchOrder(orderId));
    return;
  }

  st.round += 1;
  batch.forEach((pid) => st.invited.add(pid));
  orderDispatchState.set(orderId, st);

  const deadline = Date.now() + toMs(DISPATCH_CFG.acceptWindowSec);
  const invitePayload = {
    type: "order_invite",
    order: { id: o.id, pickup: o.pickup, dropoff: o.dropoff, fare: o.fare, items: o.items, createdAt: o.createdAt },
    round: st.round,
    deadline,
    acceptWindowSec: DISPATCH_CFG.acceptWindowSec,
  };
  batch.forEach((pid) => {
    metrics.invitesSent += 1;
    emitToPartner(pid, "order:invite", invitePayload);
  });

  ns.to(roomCustomer(o.customerId)).emit("order:dispatch", {
    orderId, round: st.round, invited: batch, remaining: Math.max(0, pending.length - batch.length), deadline,
  });
  ns.to(roomOrder(orderId)).emit("order:dispatch", {
    orderId, round: st.round, invited: batch, remaining: Math.max(0, pending.length - batch.length), deadline,
  });

  scheduleInviteTimeout(orderId, toMs(DISPATCH_CFG.acceptWindowSec), () => {
    const cur = orders.get(orderId);
    if (cur && (cur.status === "inviting" || cur.status === "pending")) dispatchOrder(orderId);
  });
}

ns.on("connection", (socket) => {
  const auth = socket.handshake.auth || {};
  const q    = socket.handshake.query || {};
  const role       = auth.role       || q.role;
  const partnerIdQ = auth.partnerId  || q.partnerId;
  const customerIdQ= auth.customerId || q.customerId;

  socket.emit("server:hello", { t: Date.now(), ns: "/rt" });

  if (role === "partner" || partnerIdQ) {
    const pid = String(partnerIdQ);
    socket.join(roomPartner(pid));
    onlinePartners.set(pid, socket.id);

    const existing = partners.get(pid) || {};
    partners.set(pid, {
      id: pid,
      socketId: socket.id,
      status: "online",
      load: existing.load ?? 0,
      capacity: existing.capacity ?? CFG.DISPATCH.MAX_LOAD,
      coords: existing.coords ?? null,
      lastSeen: nowISO(),
      meta: existing.meta ?? {},
    });
    ns.emit("partner:presence", { partnerId: pid, status: "online", t: nowISO() });
  }
  if (role === "customer" || customerIdQ) {
    const cid = String(customerIdQ);
    socket.join(roomCustomer(cid));
  }

  socket.on("order:subscribe",   ({ orderId }) => orderId && socket.join(roomOrder(orderId)));
  socket.on("order:unsubscribe", ({ orderId }) => orderId && socket.leave(roomOrder(orderId)));

  socket.on("partner:heartbeat", ({ partnerId, capacity, load }) => {
    const pid = String(partnerId || partnerIdQ || "");
    if (!pid) return;
    const p = partners.get(pid) || { id: pid };
    p.socketId = socket.id;
    p.status = "online";
    p.lastSeen = nowISO();
    if (typeof capacity === "number") p.capacity = capacity;
    if (typeof load === "number") p.load = load;
    partners.set(pid, p);
  });

  socket.on("order:track", ({ orderId }) => {
    socket.data.trackOrderId = orderId || null;
    if (orderId) socket.join(roomOrder(orderId));
  });
  socket.on("partner:location", ({ partnerId, coords }) => {
    const pid = String(partnerId || partnerIdQ || "");
    if (!pid) return;
    const p = partners.get(pid) || { id: pid };
    p.coords = coords || p.coords || null;
    p.lastSeen = nowISO();
    p.status = p.status || "online";
    partners.set(pid, p);

    const tracked = socket.data.trackOrderId;
    if (tracked) ns.to(roomOrder(tracked)).emit("order:partner_location", { orderId: tracked, coords, t: Date.now() });
  });

  socket.on("order:respond", ({ orderId, partnerId, accept }, ack) => {
    const pid = String(partnerId || partnerIdQ || "");
    const o = store().get(orderId);
    if (!o) return ack?.({ ok: false, error: "not_found" });

    if (!accept) {
      emitToPartner(pid, "order:offer:cancel", { orderId, reason: "declined" });
      return ack?.({ ok: true, accepted: false });
    }

    if (o.status === "assigned" && o.partnerId && o.partnerId !== pid) {
      emitToPartner(pid, "order:offer:cancel", { orderId, reason: "late" });
      return ack?.({ ok: false, error: "late", assignedTo: o.partnerId });
    }
    const out = assignOrder(orderId, pid);
    return ack?.(out.ok ? { ok: true, accepted: true, order: out.order } : { ok: false, error: out.error });
  });

  const doAdvance = ({ orderId, status, partnerId }) => {
    const o = store().get(orderId);
    if (!o) return { ok: false, error: "not_found" };
    const next = coerceStatus(status);
    if (!canAdvance(o.status, next)) return { ok: false, error: "invalid_transition", from: o.status, to: next };

    const pid = String(partnerId || o.partnerId || partnerIdQ || "");
    if (pid) { o.partnerId = pid; o.partner = { id: pid, ...(partners.get(pid)?.meta || {}) }; }

    o.status = next;
    o.updatedAt = Date.now();

    if (next === "delivered" && o.partnerId) {
      const p = partners.get(o.partnerId);
      if (p) { p.load = Math.max(0, (p.load ?? 0) - 1); partners.set(o.partnerId, p); }
      metrics.delivered += 1;
    }
    if (next === "cancelled") metrics.cancelled += 1;

    store().set(orderId, o);
    broadcastOrderUpdate(o);
    return { ok: true, order: o };
  };

  socket.on("order:advance", (payload, ack) => ack?.(doAdvance(payload || {})));
  socket.on("order:status",  (payload, ack) => ack?.(doAdvance(payload || {})));

  socket.on("feed:ping", (payload, cb) => cb?.({ ok: true, t: Date.now(), echo: payload?.t }));

  socket.on("disconnect", () => {
    const pid = String(partnerIdQ || "");
    if (pid) {
      onlinePartners.delete(pid);
      const p = partners.get(pid);
      if (p) { p.status = "offline"; p.socketId = null; p.lastSeen = nowISO(); partners.set(pid, p); }
      ns.emit("partner:presence", { partnerId: pid, status: "offline", t: nowISO() });
    }
  });
});

/* -------------------- Feed ETag utils -------------------- */
function etagForFeed({ q, category, page, limit, sort }) {
  const base = `${FEED_VERSION}|${q}|${category}|${page}|${limit}|${sort}`;
  return `W/"${Buffer.from(base).toString("base64")}"`;
}

/* -------------------- REST: FEED + PRODUCTS -------------------- */
app.get("/feed", (req, res) => {
  try {
    const { q = "", category = "", page = "1", limit = "20", sort = "latest" } = req.query;

    const etag = etagForFeed({ q, category, page, limit, sort });
    if (req.headers["if-none-match"] && req.headers["if-none-match"] === etag) {
      res.setHeader("ETag", etag);
      res.setHeader("Cache-Control", "public, max-age=5, stale-while-revalidate=30");
      return res.status(304).end();
    }

    let items = [...FEED];
    if (category) items = items.filter((p) => p.category.toLowerCase() === String(category).toLowerCase());
    if (q) {
      const term = String(q).toLowerCase();
      items = items.filter(
        (p) =>
          p.title.toLowerCase().includes(term) ||
          p.sku.toLowerCase().includes(term) ||
          p.category.toLowerCase().includes(term)
      );
    }

    if (sort === "price_asc") items.sort((a, b) => a.price - b.price);
    else if (sort === "price_desc") items.sort((a, b) => b.price - a.price);
    else if (sort === "rating") items.sort((a, b) => b.rating - a.rating);
    else items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const pg = Math.max(1, parseInt(page, 10) || 1);
    const lim = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
    const start = (pg - 1) * lim;
    const slice = items.slice(start, start + lim);

    res.setHeader("ETag", etag);
    res.setHeader("Cache-Control", "public, max-age=5, stale-while-revalidate=30");
    res.json({ page: pg, limit: lim, total: items.length, categories: CATEGORIES, items: slice });
  } catch (e) {
    console.error("[feed] GET /feed error:", e.message);
    res.status(500).json({ error: "feed_failed" });
  }
});

function broadcastProductEvent(type, payload) {
  if (type === "new" || type === "updated") ns.emit("feed:update", payload);
  ns.emit(`products:${type}`, payload);
}

// Create product/post (multipart or json)
async function handleCreateProduct(req, res) {
  try {
    const body = req.body || {};
    const title = String(body.title || "").trim();
    if (!title) return res.status(400).json({ error: "title_required" });

    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0) return res.status(400).json({ error: "price_invalid" });

    const category = ensureCategory(body.category);
    const id = `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const sku = String(body.sku || `SKU${1000 + FEED.length}`);
    const mrp = Number.isFinite(Number(body.mrp)) ? Number(body.mrp) : Math.round(price * 1.2);
    const stock = Math.max(0, Number.isFinite(Number(body.stock)) ? Number(body.stock) : 25);
    const rating = Number.isFinite(Number(body.rating)) ? Number(body.rating) : 4.5;

    const createdBy = {
      type: body.createdByType === "store" ? "store" : body.createdByType === "user" ? "user" : (body.storeId ? "store" : "user"),
      id: body.createdById || body.storeId || body.userId || null,
      postId: body.postId || null,
    };

    let image = body.imageUrl || body.image || "";
    if (req.file) {
      // if GCS: memoryStorage; if local: diskStorage with filename
      const uploaded = await uploadHandler(req.file, req.file.filename);
      image = uploaded.url;
    }
    if (!image) image = `https://picsum.photos/seed/${id}/640/640`;

    const now = nowISO();
    const item = {
      id, sku, title, price, mrp, category,
      rating: Number(rating.toFixed ? rating.toFixed(1) : rating),
      stock, likes: 0,
      image, images: [image],
      createdAt: now, updatedAt: now,
      createdBy, meta: body.meta ? (typeof body.meta === "string" ? JSON.parse(body.meta) : body.meta) : {},
    };

    FEED.unshift(item);
    FEED_VERSION = Date.now();
    broadcastProductEvent("new", item);
    return res.status(201).json({ ok: true, item });
  } catch (err) {
    console.error("[products] create error:", err);
    return res.status(500).json({ error: "create_failed" });
  }
}

// Update product/post
async function handleUpdateProduct(req, res) {
  try {
    const idx = FEED.findIndex((p) => p.id === req.params.id);
    if (idx < 0) return res.status(404).json({ error: "not_found" });

    const body = req.body || {};
    const current = FEED[idx];
    const updated = { ...current };

    if (body.title !== undefined) updated.title = String(body.title).trim();
    if (body.price !== undefined) updated.price = Number.isFinite(Number(body.price)) ? Number(body.price) : updated.price;
    if (body.mrp !== undefined) updated.mrp = Number.isFinite(Number(body.mrp)) ? Number(body.mrp) : updated.mrp;
    if (body.stock !== undefined) updated.stock = Math.max(0, Number.isFinite(Number(body.stock)) ? Number(body.stock) : updated.stock);
    if (body.rating !== undefined) updated.rating = Number.isFinite(Number(body.rating)) ? Number(body.rating) : updated.rating;
    if (body.category !== undefined) updated.category = ensureCategory(body.category);
    if (body.sku !== undefined) updated.sku = String(body.sku);

    let imageUrl = body.imageUrl || body.image;
    if (req.file) {
      const uploaded = await uploadHandler(req.file, req.file.filename);
      imageUrl = uploaded.url;
    }
    if (imageUrl) {
      updated.image = imageUrl;
      const imgs = new Set([...(updated.images || []), imageUrl]);
      updated.images = Array.from(imgs);
    }

    updated.updatedAt = nowISO();
    FEED[idx] = updated;
    FEED_VERSION = Date.now();

    broadcastProductEvent("updated", updated);
    return res.json({ ok: true, item: updated });
  } catch (err) {
    console.error("[products] update error:", err);
    return res.status(500).json({ error: "update_failed" });
  }
}

// Delete product/post
function handleDeleteProduct(_req, res) {
  const idx = FEED.findIndex((p) => p.id === _req.params.id);
  if (idx < 0) return res.status(404).json({ error: "not_found" });
  const [deleted] = FEED.splice(idx, 1);
  FEED_VERSION = Date.now();
  broadcastProductEvent("deleted", { id: deleted.id });
  return res.json({ ok: true, id: deleted.id });
}

/* Products + Feed routes */
app.get("/products", (req, res) => {
  const { q = "", category = "", page = "1", limit = "20", sort = "latest" } = req.query;
  let items = [...FEED];
  if (category) items = items.filter((p) => p.category.toLowerCase() === String(category).toLowerCase());
  if (q) {
    const term = String(q).toLowerCase();
    items = items.filter(
      (p) =>
        p.title.toLowerCase().includes(term) ||
        p.sku.toLowerCase().includes(term) ||
        p.category.toLowerCase().includes(term)
    );
  }
  if (sort === "price_asc") items.sort((a, b) => a.price - b.price);
  else if (sort === "price_desc") items.sort((a, b) => b.price - a.price);
  else if (sort === "rating") items.sort((a, b) => b.rating - a.rating);
  else items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const pg = Math.max(1, parseInt(page, 10) || 1);
  const lim = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const start = (pg - 1) * lim;
  const slice = items.slice(start, start + lim);

  res.json({ page: pg, limit: lim, total: items.length, categories: CATEGORIES, items: slice });
});
app.get("/products/:id", (req, res) => {
  const item = FEED.find((p) => p.id === req.params.id);
  if (!item) return res.status(404).json({ error: "not_found" });
  res.json(item);
});
app.post("/products", upload.single("image"), handleCreateProduct);
app.put("/products/:id", upload.single("image"), handleUpdateProduct);
app.patch("/products/:id", upload.single("image"), handleUpdateProduct);
app.delete("/products/:id", handleDeleteProduct);

// Mirror to /feed
app.post("/feed", upload.single("image"), handleCreateProduct);
app.patch("/feed/:id", upload.single("image"), handleUpdateProduct);
app.put("/feed/:id", upload.single("image"), handleUpdateProduct);
app.delete("/feed/:id", handleDeleteProduct);

/* -------------------- WISHLIST -------------------- */
const wishlists = new Map();
function ensureWishlist(customerId) { if (!wishlists.has(customerId)) wishlists.set(customerId, new Set()); return wishlists.get(customerId); }
function getWishlistPayload(customerId) {
  const set = ensureWishlist(customerId);
  const ids = Array.from(set);
  const items = FEED.filter((p) => set.has(p.id));
  return { customerId, ids, items, count: ids.length, updatedAt: nowISO() };
}
app.get("/wishlist/:customerId?", (req, res) => res.json(getWishlistPayload(getCustomerId(req))));
app.post("/wishlist/:customerId?", (req, res) => {
  const customerId = getCustomerId(req);
  const { productId, action = "toggle" } = req.body || {};
  if (!productId) return res.status(400).json({ error: "invalid_params", message: "productId required" });
  const set = ensureWishlist(customerId);
  if (action === "add" || (action === "toggle" && !set.has(productId))) set.add(productId);
  else if (action === "remove" || (action === "toggle" && set.has(productId))) set.delete(productId);
  const payload = getWishlistPayload(customerId);
  ns.to(roomCustomer(customerId)).emit("wishlist:update", payload);
  res.json({ ok: true, ...payload });
});
app.delete("/wishlist/:customerId/:productId", (req, res) => {
  const customerId = getCustomerId(req);
  const { productId } = req.params;
  if (!productId) return res.status(400).json({ error: "invalid_params", message: "productId required" });
  ensureWishlist(customerId).delete(productId);
  const payload = getWishlistPayload(customerId);
  ns.to(roomCustomer(customerId)).emit("wishlist:update", payload);
  res.json({ ok: true, ...payload });
});

/* -------------------- PRESENCE (REST) -------------------- */
// (unchanged)
app.get("/partners/ping", (_req, res) => res.json({ ok: true, t: Date.now() }));
app.get("/partners/:partnerId", (req, res) => {
  const p = partners.get(req.params.partnerId);
  if (!p) return res.status(404).json({ error: "not_found" });
  res.json(p);
});
app.post("/partners/online", (req, res) => {
  const { partnerId, coords, capacity, load } = req.body || {};
  if (!partnerId) return res.status(400).json({ error: "partnerId_required" });
  const existing = partners.get(partnerId) || {};
  const record = {
    id: partnerId,
    socketId: existing.socketId || null,
    status: "online",
    load: typeof load === "number" ? load : existing.load ?? 0,
    capacity: typeof capacity === "number" ? capacity : existing.capacity ?? CFG.DISPATCH.MAX_LOAD,
    coords: coords ?? existing.coords ?? null,
    lastSeen: nowISO(),
    meta: existing.meta ?? {},
  };
  partners.set(partnerId, record);
  onlinePartners.set(partnerId, existing.socketId || onlinePartners.get(partnerId) || null);
  ns.emit("partner:presence", { partnerId, status: "online", t: record.lastSeen });
  res.json({ ok: true, partner: record });
});
app.post("/partners/offline", (req, res) => {
  const { partnerId } = req.body || {};
  if (!partnerId) return res.status(400).json({ error: "partnerId_required" });
  const p = partners.get(partnerId) || { id: partnerId };
  p.status = "offline";
  p.lastSeen = nowISO();
  p.socketId = null;
  partners.set(partnerId, p);
  onlinePartners.delete(partnerId);
  ns.emit("partner:presence", { partnerId, status: "offline", t: p.lastSeen });
  res.json({ ok: true, partner: p });
});
app.post("/partners/heartbeat", (req, res) => {
  const { partnerId, coords, capacity, load } = req.body || {};
  if (!partnerId) return res.status(400).json({ error: "partnerId_required" });
  const p = partners.get(partnerId) || { id: partnerId };
  p.status = "online";
  p.lastSeen = nowISO();
  if (coords) p.coords = coords;
  if (typeof capacity === "number") p.capacity = capacity;
  if (typeof load === "number") p.load = load;
  partners.set(partnerId, p);
  res.json({ ok: true, partner: p });
});
app.get("/partners/:partnerId/orders", (req, res) => {
  const { partnerId } = req.params;
  const status = String(req.query.status || "").trim();
  const data = Array.from(orders.values()).filter((o) => {
    let ok = true;
    ok = ok && String(o.partnerId || "") === String(partnerId);
    if (status) ok = ok && String(o.status) === status;
    return ok;
  });
  res.json({ items: data });
});
app.get("/partners/:partnerId/invites", (req, res) => {
  const { partnerId } = req.params;
  const list = Array.from(orderDispatchState.entries()).flatMap(([orderId, st]) => {
    const o = orders.get(orderId);
    if (!o) return [];
    return st.invited.has(partnerId) && (o.status === "pending" || o.status === "inviting")
      ? [{ orderId, round: st.round, acceptWindowSec: DISPATCH_CFG.acceptWindowSec, order: o }]
      : [];
  });
  res.json({ items: list });
});

/* -------------------- PARTNER ORDER RESPOND (REST) -------------------- */
app.post("/partners/:partnerId/orders/:orderId/respond", (req, res) => {
  const { partnerId, orderId } = req.params;
  const { accept } = req.body || {};
  const order = orders.get(orderId);
  if (!order) return res.status(404).json({ error: "not_found" });

  if (order.status === "assigned") {
    const already = String(order.partnerId || "");
    return res.json({ ok: false, reason: "already_assigned", partnerId: already, order });
  }
  if (accept) {
    assignOrder(orderId, partnerId);
    return res.json({ ok: true, assigned: true, order: orders.get(orderId) });
  } else {
    emitToPartner(partnerId, "order:invite:closed", { orderId, reason: "declined" });
    return res.json({ ok: true, assigned: false });
  }
});
app.post("/partners/:partnerId/orders/:orderId/accept", (req, res) => {
  req.body = { ...(req.body || {}), accept: true };
  app._router.handle({ ...req, url: `/partners/${req.params.partnerId}/orders/${req.params.orderId}/respond`, method: "POST" }, res, () => {});
});
app.post("/partners/:partnerId/orders/:orderId/decline", (req, res) => {
  req.body = { ...(req.body || {}), accept: false };
  app._router.handle({ ...req, url: `/partners/${req.params.partnerId}/orders/${req.params.orderId}/respond`, method: "POST" }, res, () => {});
});

/* -------------------- ORDERS (REST) -------------------- */
app.post("/orders/quote", async (req, res) => {
  try {
    const { pickup, dropoff, pickupAddress, dropoffAddress } = req.body || {};
    const p = await ensurePoint(pickup ?? pickupAddress, "pickup");
    const d = await ensurePoint(dropoff ?? dropoffAddress, "dropoff");
    const distKm = haversineKm(p, d);
    if (!Number.isFinite(distKm)) return res.status(400).json({ error: "invalid_coords" });

    const fare = Math.max(
      CFG.QUOTE.MIN_FARE,
      Math.round(CFG.QUOTE.BASE_FARE + distKm * CFG.QUOTE.PER_KM)
    );

    res.json({
      ok: true,
      distanceKm: Number(distKm.toFixed(2)),
      fare,
      pickup: p,
      dropoff: d,
      breakdown: { base: CFG.QUOTE.BASE_FARE, perKm: CFG.QUOTE.PER_KM, minFare: CFG.QUOTE.MIN_FARE },
    });
  } catch (err) {
    const msg = err?.code === "addr_required" ? "address_required" : "quote_failed";
    res.status(400).json({ error: msg, details: err?.message });
  }
});
app.post("/orders/create", async (req, res) => {
  try {
    const { customerId, items, pickup, dropoff, pickupAddress, dropoffAddress, fare, payment, customerSocketId } = req.body || {};
    if (!customerId) return res.status(400).json({ ok: false, error: "MISSING_CUSTOMER_ID" });
    if (!Array.isArray(items) || !items.length) return res.status(400).json({ ok: false, error: "MISSING_ITEMS" });

    const p = await ensurePoint(pickup || pickupAddress, "pickup");
    const d = await ensurePoint(dropoff || dropoffAddress, "dropoff");

    const id = `ord_${Date.now()}`;
    const order = {
      id, customerId, items,
      pickup: p, dropoff: d,
      pickupAddress: pickupAddress || (typeof pickup === "string" ? pickup : ""),
      dropoffAddress: dropoffAddress || (typeof dropoff === "string" ? dropoff : ""),
      fare: fare ?? null,
      payment: payment || { method: "COD" },
      status: "pending",
      createdAt: Date.now(),
      offeredPartners: [],
      customerSocketId: customerSocketId || null,
    };

    store().set(id, order);
    await createAndDispatchOrder(order);

    metrics.ordersCreated += 1;
    return res.json({ ok: true, data: order });
  } catch (e) {
    console.error("/orders/create failed:", e?.message);
    return res.status(400).json({ ok: false, error: e?.message || "BAD_REQUEST" });
  }
});
app.get("/orders", (req, res) => {
  const { status, sort = "latest", limit, partnerId } = req.query || {};
  let rows = Array.from(store().values());
  if (status) {
    const set = new Set(String(status).split(",").map((x) => x.trim()));
    rows = rows.filter((o) => set.has(o.status));
  }
  if (partnerId) rows = rows.filter((o) => String(o.partnerId || o.partner?.id || "") === String(partnerId));
  if (sort === "latest") rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const lim = Number(limit);
  if (!Number.isNaN(lim) && lim > 0) rows = rows.slice(0, lim);
  res.json({ ok: true, data: rows });
});
app.get("/orders/:id", (req, res) => {
  const o = store().get(req.params.id);
  if (!o) return res.status(404).json({ ok: false, error: "not_found" });
  res.json({ ok: true, data: o });
});
app.post("/orders/:orderId/advance", (req, res) => {
  const { orderId } = req.params;
  const { status, partnerId } = req.body || {};
  let o = store().get(orderId);
  if (!o) return res.status(404).json({ ok: false, error: "not_found" });

  const next = coerceStatus(status);
  if (!next) return res.status(400).json({ ok: false, error: "missing_status" });

  const cur = coerceStatus(o.status);
  const wantsAssignOrPicked = next === "assigned" || next === "picked";
  const canAutoAssign = (cur === "pending" || cur === "inviting") && wantsAssignOrPicked && partnerId;

  if (canAutoAssign) {
    const out = assignOrder(orderId, String(partnerId));
    if (!out.ok) {
      return res.status(409).json({ ok: false, error: out.error, partnerId: o.partnerId });
    }
    o = out.order;
  }

  if (!canAdvance(o.status, next)) {
    return res.status(409).json({ ok: false, error: "invalid_transition", from: o.status, to: next });
  }

  const pid = String(partnerId || o.partnerId || "");
  if (pid) { o.partnerId = pid; o.partner = { id: pid, ...(partners.get(pid)?.meta || {}) }; }

  o.status = next;
  o.updatedAt = Date.now();

  if (next === "delivered" && o.partnerId) {
    const p = partners.get(o.partnerId);
    if (p) { p.load = Math.max(0, (p.load ?? 0) - 1); partners.set(o.partnerId, p); }
    metrics.delivered += 1;
  }
  if (next === "cancelled") metrics.cancelled += 1;

  store().set(orderId, o);
  broadcastOrderUpdate(o);
  res.json({ ok: true, data: o });
});
app.post("/orders/:id/status", (req, res) => {
  req.params.orderId = req.params.id;
  app._router.handle({ ...req, url: `/orders/${req.params.id}/advance`, method: "POST" }, res, () => {});
});
app.post("/orders/advance", (req, res) => {
  const { orderId, ...rest } = req.body || {};
  if (!orderId) return res.status(400).json({ ok: false, error: "missing_order_id" });
  req.params.orderId = orderId;
  req.body = rest;
  app._router.handle({ ...req, url: `/orders/${orderId}/advance`, method: "POST" }, res, () => {});
});
app.post("/orders/:id/cancel", (req, res) => {
  const { id } = req.params;
  const { reason } = req.body || {};
  const o = store().get(id);
  if (!o) return res.status(404).json({ ok: false, error: "not_found" });

  o.status = "cancelled";
  o.cancelReason = reason || null;
  o.updatedAt = Date.now();
  store().set(id, o);

  metrics.cancelled += 1;
  ns.to(roomOrder(id)).emit("order:cancelled", { orderId: id, order: o });
  if (o.customerId) ns.to(roomCustomer(o.customerId)).emit("order:cancelled", { orderId: id, order: o });
  if (o.partnerId) emitToPartner(o.partnerId, "order:cancelled", { orderId: id, order: o });

  res.json({ ok: true, data: o });
});
app.patch("/orders/:orderId", (req, res) => {
  const { orderId } = req.params;
  const delta = req.body || {};
  const o = store().get(orderId);
  if (!o) return res.status(404).json({ ok: false, error: "not_found" });

  const { status, ...rest } = delta; // forbid status here
  const updated = { ...o, ...rest, updatedAt: Date.now() };
  store().set(orderId, updated);

  broadcastOrderUpdate(updated);
  res.json({ ok: true, data: updated });
});

/* --- Store compatibility aliases --- */
app.get("/store/products", (req, res) => app._router.handle({ ...req, url: "/products", method: "GET" }, res, () => {}));
app.get("/store/products/:id", (req, res) => app._router.handle({ ...req, url: `/products/${req.params.id}`, method: "GET" }, res, () => {}));
app.post("/store/products", upload.single("image"), handleCreateProduct);
app.put("/store/products/:id", upload.single("image"), handleUpdateProduct);
app.patch("/store/products/:id", upload.single("image"), handleUpdateProduct);
app.delete("/store/products/:id", handleDeleteProduct);
app.get("/store/orders", (req, res) => app._router.handle({ ...req, url: "/orders", method: "GET" }, res, () => {}));
app.get("/store/orders/:id", (req, res) => app._router.handle({ ...req, url: `/orders/${req.params.id}`, method: "GET" }, res, () => {}));
app.post("/store/orders/create", (req, res) => app._router.handle({ ...req, url: "/orders/create", method: "POST" }, res, () => {}));
app.patch("/store/orders/:orderId", (req, res) => app._router.handle({ ...req, url: `/orders/${req.params.orderId}`, method: "PATCH" }, res, () => {}));

let VENDOR = {
  id: "vendor_demo_1",
  name: "Zypfit Vendor",
  email: "vendor@zypfit.test",
  phone: "9876543210",
  avatar: "https://i.pravatar.cc/200?img=5",
  store: { id: "store_demo_1", name: "Zypfit Fashion Hub", address: "MG Road, Bengaluru", city: "Bengaluru" },
  bank: { accountHolder: "Zypfit Vendor", accountNumber: "000111222333", ifsc: "ZYPF0001234" },
  updatedAt: new Date().toISOString(),
};
app.get("/auth/vendor/profile", (_req, res) => res.json({ ok: true, vendor: VENDOR }));
app.patch("/auth/vendor/profile", (req, res) => {
  const allowed = ["name", "email", "phone", "avatar", "store", "bank"];
  const payload = req.body || {};
  allowed.forEach((k) => {
    if (payload[k] !== undefined) {
      if (typeof payload[k] === "object" && payload[k] !== null && typeof VENDOR[k] === "object") {
        VENDOR[k] = { ...VENDOR[k], ...payload[k] };
      } else {
        VENDOR[k] = payload[k];
      }
    }
  });
  VENDOR.updatedAt = new Date().toISOString();
  res.json({ ok: true, vendor: VENDOR });
});
app.get("/store/profile", (req, res) => app._router.handle({ ...req, url: "/auth/vendor/profile", method: "GET" }, res, () => {}));
app.patch("/store/profile", (req, res) => app._router.handle({ ...req, url: "/auth/vendor/profile", method: "PATCH" }, res, () => {}));
app.get("/sales/summary", (_req, res) => {
  const now = Date.now();
  const startOfDay = new Date(); startOfDay.setHours(0,0,0,0);
  const startOfWeek = new Date(); startOfWeek.setDate(startOfWeek.getDate() - 6); startOfWeek.setHours(0,0,0,0);
  const startOfMonth = new Date(); startOfMonth.setDate(1); startOfMonth.setHours(0,0,0,0);

  const byDay = {};
  let totalOrders = 0, totalRevenue = 0;
  let dayOrders = 0, dayRevenue = 0;
  let weekOrders = 0, weekRevenue = 0;
  let monthOrders = 0, monthRevenue = 0;

  const delivered = Array.from(orders.values()).filter(o => o.status === "delivered");
  delivered.forEach(o => {
    const when = new Date(o.updatedAt || o.createdAt || now);
    const amt = Number(o.fare || 0);
    totalOrders += 1; totalRevenue += amt;
    if (when >= startOfDay)  { dayOrders  += 1; dayRevenue  += amt; }
    if (when >= startOfWeek) { weekOrders += 1; weekRevenue += amt; }
    if (when >= startOfMonth){ monthOrders+= 1; monthRevenue+= amt; }
    const key = when.toISOString().slice(0,10);
    if (!byDay[key]) byDay[key] = { orders: 0, revenue: 0 };
    byDay[key].orders += 1; byDay[key].revenue += amt;
  });

  const series = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now - i*24*3600*1000);
    const k = d.toISOString().slice(0,10);
    series.push({ date: k, ...(byDay[k] || { orders: 0, revenue: 0 }) });
  }

  const statusBuckets = Array.from(orders.values()).reduce((acc, o) => {
    acc[o.status] = (acc[o.status] || 0) + 1;
    return acc;
  }, {});

  res.json({
    updatedAt: new Date().toISOString(),
    totals: { orders: totalOrders, revenue: totalRevenue },
    today:  { orders: dayOrders,  revenue: dayRevenue },
    week:   { orders: weekOrders, revenue: weekRevenue },
    month:  { orders: monthOrders, revenue: monthRevenue },
    byDay: series,
    byStatus: statusBuckets,
  });
});
app.get("/store/summary", (req, res) => app._router.handle({ ...req, url: "/sales/summary", method: "GET" }, res, () => {}));

/* -------------------- Admin / Ops -------------------- */
app.post("/admin/dispatch/:orderId", (req, res) => {
  const { orderId } = req.params;
  if (!orders.get(orderId)) return res.status(404).json({ error: "not_found" });
  dispatchOrder(orderId);
  res.json({ ok: true });
});
app.get("/admin/config", (_req, res) => {
  res.json({
    env: ENV,
    dispatch: DISPATCH_CFG,
    quote: CFG.QUOTE,
    rateLimit: {
      bypass: RATE_BYPASS,
      trustProxy: RATE_TRUST_PROXY,
      global: RATE_CFG.global,
      perPath: RATE_CFG.perPath,
    },
  });
});
app.get("/admin/metrics", (_req, res) => res.json({ ts: Date.now(), metrics }));
app.get("/admin/state", (_req, res) => {
  res.json({
    partners: Array.from(partners.values()),
    orders: Array.from(orders.values()),
    dispatch: Array.from(orderDispatchState.entries()).map(([id, s]) => ({
      orderId: id, round: s.round, invited: Array.from(s.invited), candidates: s.candidates, fanout: s.fanout,
    })),
  });
});
app.post("/admin/reset", (_req, res) => {
  partners.clear(); onlinePartners.clear(); orders.clear();
  inviteTimers.forEach((t) => clearTimeout(t)); inviteTimers.clear(); orderDispatchState.clear();
  Object.keys(metrics).forEach((k) => (metrics[k] = 0));
  FEED_VERSION = Date.now();
  res.json({ ok: true });
});
app.post("/admin/snapshot", (_req, res) => {
  const snapshot = { ts: nowISO(), partners: Array.from(partners.entries()), orders: Array.from(orders.entries()) };
  fs.writeFileSync(CFG.SNAPSHOT_FILE, JSON.stringify(snapshot, null, 2));
  res.json({ ok: true, file: CFG.SNAPSHOT_FILE });
});
app.post("/admin/restore", (_req, res) => {
  if (!fs.existsSync(CFG.SNAPSHOT_FILE)) return res.status(404).json({ error: "snapshot_not_found" });
  const snapshot = JSON.parse(fs.readFileSync(CFG.SNAPSHOT_FILE, "utf8"));
  partners.clear(); orders.clear();
  (snapshot.partners || []).forEach(([k, v]) => partners.set(k, v));
  (snapshot.orders || []).forEach(([k, v]) => orders.set(k, v));
  res.json({ ok: true, restoredAt: nowISO(), counts: { partners: partners.size, orders: orders.size } });
});

/* -------------------- Health & Catch-all -------------------- */
app.get("/", (_req, res) => res.json({ ok: true, time: nowISO() }));
app.get("/healthz", (_req, res) => res.json({ ok: true, time: nowISO() }));
app.get("/readyz", (_req, res) => res.json({ ready: true, time: nowISO() })); // ← readiness probe
app.use((req, res) => res.status(404).json({ error: "not_found", path: req.originalUrl }));
app.use((err, _req, res, _next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "internal_error", message: err?.message || "Server error" });
});

/* -------------------- Start (adaptive binding) -------------------- */
function getLanIPs() {
  const nets = os.networkInterfaces();
  const ips = [];
  Object.values(nets).forEach((list) => {
    (list || []).forEach((i) => {
      if (i && i.family === "IPv4" && !i.internal) ips.push(i.address);
    });
  });
  return ips;
}
const requestedHost = process.env.HOST || "0.0.0.0";
const lanIps = getLanIPs();
const assigned = requestedHost === "0.0.0.0" || requestedHost === "127.0.0.1" || lanIps.includes(requestedHost);
const HOST = assigned ? requestedHost : "0.0.0.0";
if (!assigned && requestedHost !== "0.0.0.0") {
  console.warn(`[bind] HOST=${requestedHost} is not assigned. Falling back to 0.0.0.0.`);
}
const listener = server.listen(PORT, HOST, () => {
  console.log(`API + RT listening on:`);
  if (HOST === "0.0.0.0") {
    console.log(`  • http://localhost:${PORT}`);
    console.log(`  • ws://localhost:${PORT}/rt`);
    if (lanIps.length) {
      console.log(`Also reachable on your LAN:`);
      lanIps.forEach((ip) => {
        console.log(`  • http://${ip}:${PORT}`);
        console.log(`  • ws://${ip}:${PORT}/rt`);
      });
    }
  } else {
    console.log(`  • http://${HOST}:${PORT}`);
    console.log(`  • ws://${HOST}:${PORT}/rt`);
  }
});

/* -------------------- Graceful shutdown -------------------- */
function shutdown(sig) {
  console.log(`[shutdown] ${sig} received`);
  inviteTimers.forEach((t) => clearTimeout(t));
  listener.close(() => {
    console.log("[shutdown] HTTP server closed");
    io.close(() => {
      console.log("[shutdown] Socket.IO closed");
      process.exit(0);
    });
  });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
