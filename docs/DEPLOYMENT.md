# Eventora — Deployment & Local Operations Guide

## 1. Local Development (Without Docker)

1. Copy environment templates:
   - `backend/.env` (`DATABASE_URL`, `TEST_DATABASE_URL`, `JWT_SECRET`, `PAYMENT_WEBHOOK_SECRET`, `CORS_ORIGIN`, optional `REDIS_URL`, optional `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET`)
   - `frontend/.env` (`VITE_API_BASE_URL=http://localhost:5000/api`)
2. Install & migrate backend:
   ```bash
   cd backend
   npm install
   npx prisma generate
   npx prisma migrate deploy
   npm run dev
   ```
3. (Optional) Start background worker in a second terminal:
   ```bash
   cd backend
   npm run worker
   ```
4. Start frontend SPA:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## 2. Full Stack via Docker Compose (PostgreSQL + Redis + API + Worker + Frontend + Prometheus + Grafana)

```bash
docker compose up --build
```

Exposed local endpoints:
- Frontend (Nginx SPA + `/api` & `/socket.io` proxy): `http://localhost:3000`
- Backend API: `http://localhost:5000/api/health`
- Prometheus metrics: `http://localhost:5000/metrics` and Prometheus UI on `http://localhost:9090`
- Grafana Dashboards: `http://localhost:3001` (`admin` / `eventora_grafana`)

## 3. Cloud Deployment (Vercel + Neon PostgreSQL)

- **Backend Serverless Adapter:** `backend/api/index.ts` exports the Express `app` configured in `backend/vercel.json`. Socket.IO long-lived WebSocket connections require a persistent Node host (e.g., Render/Fly/Docker) or fallback polling; transactional DB operations work natively on Vercel + Neon.
- **Database Migrations:** Always run `npx prisma migrate deploy` explicitly against the target database before deploying API changes. Never run destructive resets against production databases.
- **Live Deployments:**
  - Frontend: `https://eventora-platform-pied.vercel.app`
  - Backend: `https://eventora-api-livid.vercel.app/api/health`
