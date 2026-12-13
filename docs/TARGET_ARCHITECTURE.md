# Eventora 2.0 — Target Architecture

## 1. Architectural Style: Modular Monolith + Outbox Worker

Eventora 2.0 evolves into a **Modular Monolith** backed by **PostgreSQL (authoritative state)**, **Redis (ephemeral coordination, caching, rate limits, BullMQ)**, **Background Workers**, and **Socket.IO (real-time push)**.

```text
                       ┌─────────────────────────────┐
                       │   React 18 SPA (Vite)       │
                       │ TanStack Query + Zustand    │
                       │ RHF + Zod + Socket.IO Client│
                       └──────┬───────────────┬──────┘
                              │ HTTPS REST    │ WSS (Rooms)
                              ▼               ▼
┌─────────────────────────────────────────────────────────────────┐
│                Node.js / Express Modular Monolith               │
│  Middleware: Helmet(CSP) · CORS · RateLimit · Auth · Validate   │
│                                                                 │
│  Modules (Routes → Controllers → Services → Domain → Repos):    │
│   [auth] [users] [events] [venues] [inventory] [reservations]   │
│   [bookings] [payments] [refunds] [tickets] [offers]            │
│   [notifications] [wishlist] [admin] [analytics]                │
│                                                                 │
│  Observability: Pino Logs · OpenTelemetry · Prometheus · Sentry │
└──────────────┬──────────────────────────────────┬───────────────┘
               │ ACID Transactions + Outbox       │ Cache / Locks / Queues
               ▼                                  ▼
┌──────────────────────────────┐     ┌────────────────────────────┐
│   PostgreSQL (Source of      │     │           Redis            │
│   Truth: Holds, Bookings,    │     │ · Rate Limiting            │
│   Payments, Outbox, Audit)   │     │ · Hot Read Cache           │
└──────────────┬───────────────┘     │ · BullMQ Queues            │
               │                     │ · Socket.IO Adapter        │
               │ Outbox Relay        └────────────┬───────────────┘
               └───────────────►──────────────────▼
                               ┌──────────────────────────────────┐
                               │     BullMQ Background Workers    │
                               │ · Hold Expiry Sweeper            │
                               │ · Outbox Dispatcher              │
                               │ · Email & Notification Sender    │
                               │ · Ticket / QR / PDF Generator    │
                               │ · Payment Reconciliation         │
                               └──────────────────────────────────┘
```

---

## 2. Backend Module Layout (`backend/src/`)

```text
backend/src/
├── config/                  # Validated typed env, Prisma, Redis, CORS, Helmet CSP
├── common/
│   ├── errors/              # AppError hierarchy (standard { error: { code, message } })
│   ├── middleware/          # authenticate, authorize, csrf, rateLimit, validate, errorHandler
│   └── utils/               # crypto, idempotency, bookingReference, decimal helpers
├── infrastructure/
│   ├── database/            # Prisma client + transaction helper
│   ├── redis/               # ioredis client & graceful shutdown
│   ├── queues/              # BullMQ queue definitions + retry/DLQ policies
│   ├── mailer/              # Nodemailer SMTP / Ethereal transport
│   ├── payments/            # PaymentProvider interface + Razorpay/Stripe adapter
│   ├── realtime/            # Socket.IO server + JWT handshake + event/user rooms
│   └── observability/       # Pino logger, Prometheus metrics, OpenTelemetry, Sentry
├── modules/
│   ├── auth/                # Register, login, refresh rotation, logout, reset, verify
│   ├── users/               # Profile, user management
│   ├── venues/              # Venue & seat layout definitions
│   ├── events/              # Event CRUD, search, availability queries
│   ├── inventory/           # Seat availability & atomic capacity transitions
│   ├── reservations/        # 5-min SeatHold creation, extension, release, expiry
│   ├── bookings/            # State machine, idempotent booking creation, cancellation
│   ├── payments/            # Order creation, signature check, webhooks, reconciliation
│   ├── refunds/             # Refund initiation & status tracking
│   ├── tickets/             # Ticket generation, QR signing/verification
│   ├── offers/              # Promotional codes & eligibility calculation
│   ├── notifications/       # Notification center & availability subscriptions
│   ├── wishlist/            # Saved events
│   ├── admin/               # Admin operations & audit views
│   └── analytics/           # Operational & revenue metrics repository/service
├── workers/                 # Standalone worker entrypoint (BullMQ + Outbox relay)
├── app.ts                   # Express app factory (HTTP + REST)
└── server.ts                # HTTP + Socket.IO server bootstrap
```

---

## 3. Booking & Payment State Machine

### Booking Lifecycle
- **Happy Path:** `PENDING` → `RESERVED` (5-min `SeatHold`) → `PAYMENT_PENDING` → `CONFIRMED`
- **Failure / Cancellation Paths:**
  - Hold expires before payment → `RESERVATION_EXPIRED` (seats released)
  - Payment fails / tampered → `PAYMENT_FAILED` (seats released)
  - Confirmed booking cancelled before event start → `CANCELLED` → `REFUND_PENDING` → `REFUNDED` (seats restored)

### Transactional Outbox Flow
1. Inside `prisma.$transaction`: update booking/hold/payment state **and** insert an `OutboxEvent` row (`BOOKING_CONFIRMED`, `SEATS_RELEASED`, `TICKET_EMAIL_REQUESTED`, `RESTOCK_DETECTED`).
2. Outbox relay polls/publishes `OutboxEvent` rows to **BullMQ** (marking `publishedAt`) and emits non-sensitive **Socket.IO** updates (`seat_status_changed` to `event:<id>`, `notification_created` to `user:<id>`).
3. Workers process jobs with exponential backoff + dead-letter queue (`DLQ`), ensuring zero lost emails or notifications even across server restarts.

---

## 4. Feature-Based Frontend Architecture (`frontend/src/`)

```text
frontend/src/
├── app/                     # AppProviders (QueryClient, Theme, Toast, Auth, Socket, ErrorBoundary)
├── shared/
│   ├── api/                 # Fetch client with automatic silent refresh + Idempotency-Key header
│   ├── components/          # Reusable UI primitives, Skeletons, ErrorBoundary, Navbar
│   ├── hooks/               # useSocketRoom, useDebounce, useCountdown
│   ├── stores/              # Zustand stores (authStore, checkoutStore, themeStore)
│   ├── types/               # Shared API DTOs
│   └── utils/               # Currency, date, QR helpers
└── features/
    ├── auth/                # Login, Register, Password Reset, Email Verification
    ├── discovery/           # Home Spotlight, Explore Events, Filters
    ├── event-details/       # Event Detail, Offers, Notify Me alerts
    ├── seat-selection/      # Interactive live-synced Seat Map + 5-min hold timer
    ├── checkout/            # Attendee form (RHF + Zod) + Payment initiation & recovery
    ├── bookings/            # My Bookings + Cancellation + Refund status
    ├── tickets/             # Digital QR Passes + 1-page Print/PDF + Email
    ├── wishlist/            # Saved events
    ├── notifications/       # Real-time Notification Center
    └── admin/               # Analytics Dashboard, Event/Venue/Offer Management, Audit Views
```

All route pages load lazily via `React.lazy` + `Suspense` to split initial bundle size.

---

## 5. Deployment Compatibility Strategy
- **Existing Live Vercel + Neon Stack:** Preserved as the fast cloud preview/production path during modularization and database upgrades (`backend/api/index.ts` + `frontend/vercel.json`).
- **Docker Compose Full Stack (Local & Self-Hosted):** Runs `postgres`, `redis`, `backend` (Express + Socket.IO), `worker` (BullMQ + Outbox + Hold Expiry), `frontend`, `prometheus`, and `grafana` for features requiring persistent long-lived processes (BullMQ workers & WebSockets).
