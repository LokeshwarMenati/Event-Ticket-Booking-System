# Eventora 2.0 — Technical Architecture Decision Records (ADRs)

---

### ADR-001: Modular Monolith vs. Microservices
- **Decision:** Evolve Eventora into a **Modular Monolith** with strict internal module boundaries and a separate worker process, rather than splitting into microservices.
- **Context:** Eventora's domain models (`Event`, `SeatHold`, `Booking`, `Payment`, `OutboxEvent`) require tight ACID consistency across reservations, payments, and inventory.
- **Trade-offs:** Avoids distributed-transaction complexity (2PC/Saga across separate DBs), network hops, and operational overhead while preserving clean module separation so any bounded context (e.g., `notifications` or `payments`) can be extracted later if scale demands it.

### ADR-002: PostgreSQL as Authoritative Seat Inventory (Never Redis)
- **Decision:** PostgreSQL ACID transactions and unique constraints remain the sole source of truth for seat availability and holds. Redis is restricted to caching, rate limiting, BullMQ queues, and Socket.IO pub/sub.
- **Context:** Cache evictions, network partitions, or Redis restarts must never cause double-sold seats or phantom inventory.
- **Trade-offs:** Slightly higher write latency on checkout vs. Redis-only locks, mitigated via indexed row-level locks, short transaction scopes (moving emails/notifications out via Outbox), and Neon/Postgres connection pooling.

### ADR-003: Transactional Outbox + BullMQ for Side Effects
- **Decision:** Write domain side effects (`OutboxEvent`) inside the same PostgreSQL transaction as the booking/payment mutation, and relay them asynchronously to BullMQ workers.
- **Context:** Currently `booking.service.ts` writes notifications synchronously and `offer.service.ts` fans out notifications inside HTTP handlers. Direct queue publishing after commit risks silent data loss if the app crashes between commit and Redis publish.
- **Trade-offs:** Adds an `outbox_events` table and polling/relay loop (introducing ~100–500ms eventual consistency for emails/notifications) in exchange for at-least-once delivery and fast HTTP response times.

### ADR-004: Short-Lived Access JWT + Rotating `httpOnly` Refresh Token Cookie
- **Decision:** Replace the single `7d` `localStorage` JWT with a `15m` access JWT held in memory plus an `httpOnly; SameSite=Lax/Strict` rotating refresh token persisted in `Session` and `RefreshToken` tables with reuse detection.
- **Context:** `localStorage` tokens survive XSS compromises and cannot be revoked server-side on logout or theft.
- **Trade-offs:** Requires a silent `/auth/refresh` flow on page reload and CSRF protection on cookie-authenticated endpoints, while eliminating long-lived token exposure and enabling instant session revocation.

### ADR-005: Normalized Venue/Seat/Hold Tables with Backward-Compatible API
- **Decision:** Introduce normalized `Venue`, `Seat`, `SeatHold`, `SeatHoldItem`, `BookingItem`, and `Ticket` tables while keeping `POST /api/events/:id/book` compatible with `{ tickets }` (auto-allocating open seats or creating an instant hold + confirmation when called without a prior `holdId` in legacy/assessment clients).
- **Context:** Preserves 100% compliance with the Incubyte assessment API contract while enabling real 5-minute seat holds, seat-tier layouts, and DB-level unique seat protection.

### ADR-006: Idempotency Keys & Webhook Deduplication
- **Decision:** Require/support an `Idempotency-Key` stored in `IdempotencyKey` (scoped by `userId` + `route` + `key`) for booking/payment mutations, and store every processed provider event ID in `PaymentWebhookEvent`.
- **Context:** Network retries and duplicate provider webhooks are inevitable in production payment flows.
- **Trade-offs:** Requires careful key lifecycle cleanup and request-hash comparison (`409` if same key is reused with different payload) in exchange for safe exactly-once booking/payment behavior.

### ADR-007: TanStack Query + Zustand + React Hook Form on Frontend
- **Decision:** Adopt TanStack Query for server state (events, bookings, notifications, admin stats), Zustand for client/checkout/theme/auth session state, and React Hook Form + Zod for complex forms, retaining Eventora's existing Tailwind + Framer Motion design system.
- **Context:** Removes duplicated `useState`/`useEffect` fetching boilerplate across 13 pages, enables cache invalidation on Socket.IO events, and improves checkout resilience.

### ADR-008: Vercel + Neon Compatibility Alongside Docker Compose
- **Decision:** Keep Vercel (`eventora-platform` + `eventora-api`) + Neon PostgreSQL operational while introducing Docker Compose for full-stack local/containerized execution of persistent Redis, BullMQ workers, Socket.IO, Prometheus, and Grafana.
- **Context:** Vercel serverless functions cannot host long-running BullMQ worker loops or stateful WebSocket servers; Docker Compose (or dedicated container hosts like Railway/Render/Fly) cleanly hosts persistent workers and Redis while REST + Postgres remain Vercel-compatible.
