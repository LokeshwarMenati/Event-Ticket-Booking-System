# Eventora 2.0 — System Architecture

Eventora uses a **modular monolith** architecture with clear separation between HTTP transport, domain rules, persistence, background workers, and real-time delivery.

## High-Level System Diagram

```text
+-------------------------------------------------------------------+
|                   React 18 + Vite Frontend SPA                    |
|   TanStack Query (server state) | Zustand (UI/checkout state)     |
|   React Hook Form + Zod         | Socket.IO Client                |
+-------------------------+----------------------+------------------+
                          | HTTPS / REST JSON    | WebSocket (JWT)
                          v                      v
+-------------------------------------------------------------------+
|                   Node.js + Express Backend API                   |
|  Middleware: Helmet CSP -> CORS -> CookieParser -> RateLimiter    |
|             -> RequestContext (Pino + Prometheus + Request-ID)    |
|  Auth: JWT Access Token + HttpOnly Refresh Rotation + Double-CSRF |
+-------------------------+----------------------+------------------+
                          |                      |
                          | Prisma ORM           | Socket.IO Server
                          v                      v
               +--------------------+   event:<id> / user:<id> rooms
               | PostgreSQL (Neon)  |
               | Source of Truth    |
               | - Events & Seats   |
               | - SeatHolds (5m)   |
               | - Bookings/Tickets |
               | - Payments/Refunds |
               | - OutboxEvents     |
               +---------+----------+
                         |
                         v
+-------------------------------------------------------------------+
|           Background Worker (src/workers/worker.ts)               |
|  - Transactional Outbox Relay (Exponential Backoff + DEAD_LETTER) |
|  - Stale Seat Hold Expiration Sweeper (every 30s)                 |
|  - BullMQ + Redis Queues (when REDIS_URL is configured)           |
+-------------------------------------------------------------------+
```

## Backend Layering

```text
Routes -> Middleware (JWT, RBAC, CSRF, Zod) -> Controllers -> Services -> Domain State Machines / Repositories -> Prisma / PostgreSQL
```

- **Routes (`src/routes/`):** Bind REST endpoints, authentication/authorization guards, rate limiters, and Zod validation schemas.
- **Controllers (`src/controllers/`):** Thin HTTP adapters reading `req.user`, headers (`Idempotency-Key`, signature headers), and delegating to services.
- **Services (`src/services/`):** Own transactional boundaries (`prisma.$transaction`), ownership enforcement, concurrency-safe updates, and outbox enqueueing.
- **Domain (`src/domain/`):** Pure state machines (`bookingStateMachine.ts`, `paymentStateMachine.ts`) enforcing valid lifecycle transitions.
- **Infrastructure (`src/infrastructure/`):**
  - `payments/gateway.ts`: Razorpay REST test adapter & `HMAC_SANDBOX` signature/webhook verifier.
  - `redis/client.ts` & `queues/bullmq.ts`: Optional Redis caching & BullMQ queues with DB fallback when `REDIS_URL` is unset.
  - `realtime/socket.ts`: JWT-authenticated Socket.IO room broadcaster.
  - `observability/`: Pino redacted logger, `prom-client` `/metrics` registry, OpenTelemetry span helpers, and env-guarded Sentry reporting.

## Frontend Architecture

- **Route Code Splitting:** Pages in `frontend/src/App.tsx` load via `React.lazy` + `Suspense` wrapped in a global `ErrorBoundary`.
- **State Separation:** Server queries and mutations use **TanStack Query** (`@tanstack/react-query`); client theme and checkout state use **Zustand** (`stores/themeStore.ts`, `stores/checkoutStore.ts`).
- **Silent Auth Refresh:** `frontend/src/api/client.ts` handles `401` responses via single-flight `POST /api/auth/refresh` using HttpOnly refresh cookies and `x-csrf-token`.
