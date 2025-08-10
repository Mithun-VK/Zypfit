// services/mock-backend/src/server.js
const express = require('express');
const http = require('http');
const cors = require('cors');
const logger = require('./logger');
const { PORT, PERSIST } = require('./config');
const { state } = require('./db/memory');
const persist = require('./db/persist');
const { init: initWs } = require('./ws/index');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(logger);

app.use((req,res,next)=>{
  // attach io later after server creation
  req.io = app.get('io');
  // decode token if present
  const auth = req.headers['authorization'];
  if (auth && auth.startsWith('Bearer ')){
    const token = auth.slice(7);
    try {
      req.user = JSON.parse(Buffer.from(token, 'base64').toString('utf8'));
    } catch { req.user = null; }
  } else {
    req.user = null;
  }
  next();
});

app.get('/health', (_req,res)=>res.json({ ok:true }));

app.use('/auth', require('./rest/auth.routes'));
app.use('/stores', require('./rest/stores.routes'));
app.use('/products', require('./rest/products.routes'));
app.use('/orders', require('./rest/orders.routes'));
app.use('/partners', require('./rest/partners.routes'));

async function seed(){
  const seedDir = path.join(__dirname, '..', 'data');
  const data = {
    users: require(path.join(seedDir,'users.json')),
    stores: require(path.join(seedDir,'stores.json')),
    products: require(path.join(seedDir,'products.json')),
    partners: require(path.join(seedDir,'partners.json')),
    orders: require(path.join(seedDir,'orders.json')),
    invites: require(path.join(seedDir,'invites.json')),
  };
  Object.assign(state, data);
}

async function start(){
  if (PERSIST){ await persist.load(); } else { await seed(); }
  const server = http.createServer(app);
  const io = initWs(server);
  app.set('io', io);
  server.listen(PORT, ()=>console.log(`mock-backend listening on :${PORT}`));
}

if (process.argv.includes('--seed')){
  seed().then(()=>console.log('seeded')).catch(console.error);
} else {
  start().catch(console.error);
}
