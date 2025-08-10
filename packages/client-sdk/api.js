// packages/client-sdk/api.js
const { getToken } = require('./auth');

let base = process.env.MOCK_BASE_URL || 'http://localhost:4000';

function setBaseURL(url){ base = url; }

function getHeaders(){
  const h = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) h['Authorization'] = `Bearer ${token}`;
  return h;
}

async function request(path, opts={}, retries=2){
  const url = (opts.baseURL || base) + path;
  const cfg = { method: opts.method || 'GET', headers: { ...getHeaders(), ...(opts.headers||{}) } };
  if (opts.body) cfg.body = JSON.stringify(opts.body);
  try {
    const res = await fetch(url, cfg);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err){
    if (retries>0){ await new Promise(r=>setTimeout(r, (3-retries)*200)); return request(path, opts, retries-1); }
    throw err;
  }
}

module.exports = { setBaseURL, request };
