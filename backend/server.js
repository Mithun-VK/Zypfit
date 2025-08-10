// backend/server.js
import express from "express";
import http from "http";
import cors from "cors";
import { Server } from "socket.io";
import os from "os";

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

// -------------------- In-memory data (demo) --------------------
const onlinePartners = new Map(); // partnerId -> socket.id

// FEED: simple fashion items (https images so RN <Image> can render)
let FEED = [];
const CATEGORIES = ["Men", "Women", "Kids", "Accessories", "Footwear"];

function seedFeed() {
  const base = [
    { title: "Classic White Tee", price: 399, category: "Men" },
    { title: "Oversized Hoodie", price: 1299, category: "Women" },
    { title: "Denim Jacket", price: 1899, category: "Men" },
    { title: "Floral Dress", price: 1599, category: "Women" },
    { title: "Running Shoes", price: 2199, category: "Footwear" },
    { title: "Kids Graphic Tee", price: 349, category: "Kids" },
    { title: "Leather Belt", price: 499, category: "Accessories" },
    { title: "Slim Fit Jeans", price: 1499, category: "Men" },
    { title: "Athleisure Leggings", price: 999, category: "Women" },
    { title: "Sports Cap", price: 299, category: "Accessories" },
  ];

  FEED = base.map((item, idx) => ({
    id: `prod_${idx + 1}`,
    sku: `SKU${1000 + idx}`,
    title: item.title,
    price: item.price,
    mrp: Math.round(item.price * 1.2),
    category: item.category,
    rating: Number((4 + Math.random() * 1).toFixed(1)),
    stock: 10 + Math.floor(Math.random() * 30),
    likes: Math.floor(Math.random() * 50),
    image: `https://picsum.photos/seed/zypfit_${idx}/640/640`,
    createdAt: new Date(Date.now() - idx * 3600_000).toISOString(),
    updatedAt: new Date().toISOString(),
  }));
}
seedFeed();

// ORDERS (demo)
const orders = new Map(); // orderId -> order object

// -------------------- Socket.io namespace --------------------
const ns = io.of("/rt");
const roomPartner = (id) => `partner:${id}`;
const roomCustomer = (id) => `customer:${id}`;
const roomOrder = (id) => `order:${id}`;

ns.on("connection", (socket) => {
  const auth = socket.handshake.auth || {};
  if (auth.partnerId) socket.join(roomPartner(auth.partnerId));
  if (auth.customerId) socket.join(roomCustomer(auth.customerId));

  socket.on("partner:online", ({ partnerId }) => {
    onlinePartners.set(partnerId, socket.id);
    socket.join(roomPartner(partnerId));
  });

  socket.on("partner:offline", ({ partnerId }) => {
    onlinePartners.delete(partnerId);
    socket.leave(roomPartner(partnerId));
  });

  socket.on("partner:location", ({ partnerId, coords }) => {
    // persist if needed
  });

  socket.on("order:respond", ({ orderId, partnerId, accept }) => {
    const order = orders.get(orderId);
    if (!order || order.status !== "pending") return;

    if (!accept) {
      socket.emit("order:expired", { orderId });
      return;
    }

    order.partnerId = partnerId;
    order.status = "assigned";
    order.assignedAt = new Date().toISOString();
    orders.set(orderId, order);

    ns.to(roomPartner(partnerId)).emit("order:assigned", order);
    ns.to(roomCustomer(order.customerId)).emit("order:assigned", order);
    ns.to(roomOrder(orderId)).emit("order:assigned", order);
  });
});

// -------------------- REST: FEED --------------------
/**
 * GET /feed
 * Query: q, category, page=1, limit=20, sort=latest|price_asc|price_desc|rating
 */
app.get("/feed", (req, res) => {
  try {
    const { q = "", category = "", page = "1", limit = "20", sort = "latest" } = req.query;

    let items = [...FEED];

    if (category) {
      items = items.filter((p) => p.category.toLowerCase() === String(category).toLowerCase());
    }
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

    const pg = Math.max(1, parseInt(page, 10));
    const lim = Math.min(50, Math.max(1, parseInt(limit, 10)));
    const start = (pg - 1) * lim;
    const slice = items.slice(start, start + lim);

    res.json({
      page: pg,
      limit: lim,
      total: items.length,
      categories: CATEGORIES,
      items: slice,
    });
  } catch (e) {
    console.error("[feed] GET /feed error:", e.message);
    res.status(500).json({ error: "feed_failed" });
  }
});

app.post("/feed/:id/like", (req, res) => {
  const { id } = req.params;
  const idx = FEED.findIndex((p) => p.id === id);
  if (idx < 0) return res.status(404).json({ error: "not_found" });

  FEED[idx] = { ...FEED[idx], likes: (FEED[idx].likes || 0) + 1, updatedAt: new Date().toISOString() };
  const item = FEED[idx];

  ns.emit("feed:update", item);
  res.json({ ok: true, item });
});

app.post("/feed/refresh", (req, res) => {
  const n = FEED.length + 1;
  const newItem = {
    id: `prod_${n}`,
    sku: `SKU${1000 + n}`,
    title: `New Drop #${n}`,
    price: 999,
    mrp: 1299,
    category: CATEGORIES[n % CATEGORIES.length],
    rating: 4.6,
    stock: 25,
    likes: 0,
    image: `https://picsum.photos/seed/zypfit_${n}/640/640`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  FEED.unshift(newItem);
  ns.emit("feed:update", newItem);
  res.json({ ok: true, item: newItem });
});

// -------------------- REST: ORDERS --------------------
app.post("/orders/create", (req, res) => {
  const { customerId, items, pickup, dropoff, fare } = req.body;
  const orderId = `ord_${Date.now()}`;
  const expiresAt = new Date(Date.now() + 30_000).toISOString();
  const order = {
    id: orderId,
    customerId,
    items,
    pickup,
    dropoff,
    fare: fare ?? 0,
    status: "pending",
    createdAt: new Date().toISOString(),
    expiresAt,
  };
  orders.set(orderId, order);

  for (const [partnerId] of onlinePartners) {
    ns.to(roomPartner(partnerId)).emit("order:invite", order);
  }

  setTimeout(() => {
    const o = orders.get(orderId);
    if (o && o.status === "pending") {
      o.status = "expired";
      orders.set(orderId, o);
    }
  }, 30_000);

  res.json({ success: true, order });
});

app.post("/orders/update", (req, res) => {
  const { orderId, status } = req.body;
  const order = orders.get(orderId);
  if (!order) return res.status(404).json({ error: "not_found" });

  order.status = status;
  order.updatedAt = new Date().toISOString();
  orders.set(orderId, order);

  ns.to(roomPartner(order.partnerId || "")).emit("order:update", order);
  ns.to(roomCustomer(order.customerId)).emit("order:update", order);
  ns.to(roomOrder(orderId)).emit("order:update", order);

  res.json({ success: true, order });
});

// -------------------- Health --------------------
app.get("/", (_, res) => res.send("Q-Commerce Realtime OK"));

// -------------------- Start --------------------
const PORT = process.env.PORT || 5001;

// Helper to print LAN IPs for convenience
function getLanIPs() {
  const nets = os.networkInterfaces();
  const ips = [];
  Object.values(nets).forEach((list) => {
    (list || []).forEach((i) => {
      if (i.family === "IPv4" && !i.internal) ips.push(i.address);
    });
  });
  return ips;
}

server.listen(PORT, "0.0.0.0", () => {
  const ips = getLanIPs();
  console.log(`API + RT listening on:`);
  console.log(`  • http://0.0.0.0:${PORT}`);
  ips.forEach((ip) => {
    console.log(`  • http://${ip}:${PORT}   ← use this in app.json BACKEND_URL`);
    console.log(`  • ws://${ip}:${PORT}/rt  ← socket namespace`);
  });
});
