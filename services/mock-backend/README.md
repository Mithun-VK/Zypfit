# Mock Backend + SDK Monorepo

Runbook:
1) pnpm install
2) cp services/mock-backend/.env.example services/mock-backend/.env
3) pnpm dev:backend
4) Point your RN apps to http://localhost:4000 and import SDK from /packages/client-sdk

Acceptance:
- REST on :4000, Socket.IO at /ws.
- Deterministic Chennai seeds.
- Orders dispatch to nearest online rider with 10s claim window and automatic fallback.
- PERSIST=true writes to services/mock-backend/data/*.json.
