# Eventora 2.0 — Repository Architecture & Engineering Audit

**Audit Scope:** Full inspection of `e:\EVENTORA\backend`, `e:\EVENTORA\frontend`, `backend/prisma/schema.prisma`, migrations, tests, environment configs, and Vercel/Neon deployment setup.  
**Rule Followed:** Every finding below is grounded in direct inspection of the existing codebase. No assumptions were made without checking source files.

---

## 1. Executive Summary

Eventora 1.0 is a clean, working full-stack Express + Prisma + PostgreSQL + React SPA deployed on Vercel and Neon PostgreSQL, with atomic conditional seat decrementing and 4 backend integration test suites (`Jest + Supertest`) plus frontend `Vitest` journey tests.

However, to operate at **senior-level commercial ticketing standards** (temporary seat holds, payment provider lifecycle, real-time seat updates, distributed background jobs, refresh-token security, observability, and CI/CD), the current architecture has specific structural, concurrency, security, and scalability gaps documented below.

---

## 2. Detailed Findings by Subsystem

### A. Booking Engine & Seat Inventory
- **Current Implementation:** `bookingService.bookTickets` (`backend/src/services/booking.service.ts`) executes `tx.event.updateMany` (`availableSeats >= tickets`) inside `prisma.$transaction`, checks `seatNumbers` (`String[]`) via `hasSome` on `CONFIRMED` bookings, and creates a `CONFIRMED` `Booking` immediately. `BookModal.tsx` renders an `A`–`K` grid capped at 80 seats.
- **Problems:**
  1. **No Temporary Seat Holds (`SeatHold`):** A user cannot lock seats for 5 minutes while completing payment; another user can steal the seat mid-checkout.
  2. **No Idempotency Keys (`IdempotencyKey`):** Retrying `POST /api/events/:id/book` due to a mobile timeout creates duplicate bookings and charges/decrements seats twice.
  3. **Denormalized `seatNumbers String[]`:** Relies on array overlap (`hasSome`) in application logic rather than normalized `Venue` → `Seat` → `SeatHoldItem` / `BookingItem` tables with relational foreign keys and database unique constraints.
  4. **Single-State Booking Lifecycle:** `BookingStatus` only has `CONFIRMED` and `CANCELLED`; lacks `PENDING`, `RESERVED`, `PAYMENT_PENDING`, `PAYMENT_FAILED`, `RESERVATION_EXPIRED`, `REFUND_PENDING`, and `REFUNDED`.
  5. **Grid Cap:** Events with `totalSeats > 80` (e.g., 320-seat cricket stadium) only display 80 grid seats in `BookModal.tsx`.
- **Why It Matters:** Real ticketing systems separate **inventory reservation** (short TTL hold) from **payment settlement** so seats aren't lost to abandoned checkouts or double-booked on retry.
- **Proposed Solution:** Normalize `Venue`, `Seat`, `SeatHold`, `SeatHoldItem`, `BookingItem`, `Ticket`, and `IdempotencyKey`; implement atomic 5-minute holds inside PostgreSQL transactions, state-machine transitions, and automatic BullMQ expiry cleanup.
- **Files Affected:** `backend/prisma/schema.prisma`, `backend/src/services/booking.service.ts`, new `inventory` / `seat-reservation` modules, `frontend/src/components/BookModal.tsx`.
- **Testing Requirements:** Multi-user same-seat contention, concurrent hold expiration, duplicate `Idempotency-Key` replay, cancellation race conditions, transaction rollback verification.

### B. Payment Lifecycle & Financial Integrity
- **Current Implementation:** No payment provider SDK, `Payment` model, `Refund` model, or webhook handler exists anywhere in `backend/src/` or `frontend/src/`. Bookings transition straight to `CONFIRMED`.
- **Problems:** No payment order creation, no webhook signature verification, no payment reconciliation when a browser disconnects mid-redirect, and no refund state machine upon cancellation.
- **Why It Matters:** Confirming tickets without verified provider settlement causes revenue leakage, and unverified or non-idempotent webhooks create duplicate confirmations or unrefunded cancellations.
- **Proposed Solution:** Introduce `Payment`, `Refund`, and `PaymentWebhookEvent` models; integrate Razorpay or Stripe test-mode adapter with server-computed amounts, HMAC/webhook signature verification, idempotent webhook deduplication, and refund workflow on cancellation.
- **Files Affected:** `backend/prisma/schema.prisma`, new `payments` & `refunds` modules, `frontend` Checkout & Payment status pages.
- **Testing Requirements:** Signed vs tampered webhook verification, duplicate webhook replay, browser disconnect recovery, payment failure transitioning hold/booking cleanly, partial/full refund state transitions.

### C. Authentication, Authorization & Security
- **Current Implementation:** `auth.service.ts` signs a single `7d` JWT (`env.jwtExpiresIn`); `authenticate` (`backend/src/middleware/auth.ts`) verifies Bearer tokens statelessly; `AuthContext.tsx` persists `eventora_token` in `localStorage`. `app.ts` uses default `helmet()`.
- **Problems:**
  1. **Long-Lived `localStorage` JWT:** Vulnerable to token exfiltration via XSS and cannot be revoked on logout or compromise.
  2. **No Refresh Token Rotation / Reuse Detection:** Missing `Session` and `RefreshToken` persistence.
  3. **No Rate Limiting / Login Throttling:** `/api/auth/login`, `/api/auth/register`, and `/api/events/:id/book` have no Redis-backed rate limiter.
  4. **Missing Account Lifecycle & Auditability:** No email verification, password reset flow, or `AuditLog` trail for sensitive admin/booking/payment actions.
  5. **CSRF & CSP:** Cookie-based refresh flow will require CSRF token protection (`SameSite` + double-submit/origin checks) and explicit CSP directives in `helmet()`.
- **Why It Matters:** Compromised tokens remain valid for 7 days, brute-force login attempts are unthrottled, and admin mutations lack an immutable audit trail.
- **Proposed Solution:** Short-lived access token (15m, in memory on client) + rotating `httpOnly` refresh token cookie backed by `Session` & `RefreshToken` tables with reuse-family revocation, Redis rate limiting, CSRF protection, and `AuditLog`.
- **Files Affected:** `backend/src/middleware/auth.ts`, `backend/src/services/auth.service.ts`, `backend/src/app.ts`, `backend/prisma/schema.prisma`, `frontend/src/context/AuthContext.tsx`, `frontend/src/api/client.ts`.
- **Testing Requirements:** Expired access token rejection, refresh rotation, stolen refresh token reuse revoking entire family, rate-limit `429` tests, IDOR/RBAC negative tests.

### D. Backend Modularization & Separation of Concerns
- **Current Implementation:** `user.repository.ts` and `event.repository.ts` exist, while `booking.service.ts`, `offer.service.ts`, `wishlist.service.ts`, `notification.service.ts`, `subscription.service.ts`, and `admin.routes.ts` query `prisma` directly. `admin.routes.ts` executes raw aggregation queries directly inside the Express route handler.
- **Problems:**
  1. Inconsistent repository boundaries (some services couple directly to Prisma client).
  2. `admin.routes.ts` bypasses Controller/Service/Repository layers (`routes → DB`).
  3. Domain state-transition logic and infrastructure side effects (Nodemailer email, notifications) are mixed inside services.
  4. `offerService.createOffer` fetches all `USER` records and inserts `Notification` rows synchronously inside the HTTP request.
- **Why It Matters:** Tight coupling makes unit testing domain rules difficult and causes HTTP latency spikes when side effects grow (e.g., 100k users receiving offer notifications).
- **Proposed Solution:** Reorganize into modular-monolith feature directories under `backend/src/modules/<module>/` with explicit `routes`, `controller`, `service`, `repository`, `domain`, and `validator` files, plus `infrastructure/` (Redis, BullMQ, Mailer, Socket.IO, Logger) and `workers/`.
- **Files Affected:** `backend/src/**` (incremental refactor preserving existing `/api/*` paths).
- **Testing Requirements:** Unit tests for domain state machines & pricing, plus full existing 31-test regression suite passing unchanged.

### E. Distributed Processing, Real-Time Sync & Scalability
- **Current Implementation:** Email sending (`emailService`), event update notifications, and restock notifications run synchronously during HTTP requests. No Redis, BullMQ, Transactional Outbox, or Socket.IO exists.
- **Problems:**
  1. **Dual-Write Risk:** Sending emails or queueing notifications directly after DB commit risks lost events if the process crashes or Vercel serverless function terminates early.
  2. **Stale Seat UI:** Users viewing the seat map do not see live seat holds or bookings made by other users until page reload or booking failure.
  3. **Unbounded Fan-out:** Synchronous `createMany` on all users for offers will time out under large user bases.
- **Why It Matters:** Production flash sales require non-blocking side effects, guaranteed event delivery (Outbox → BullMQ), and real-time seat visibility.
- **Proposed Solution:** Add `OutboxEvent` table + BullMQ workers (Redis) for emails, notifications, PDF/ticket generation, 5-minute hold expiry cleanup, and reconciliation; add Socket.IO event/user rooms with JWT socket auth.
- **Files Affected:** `backend/prisma/schema.prisma`, new `workers/` and `infrastructure/` layers, `frontend` socket hooks.
- **Testing Requirements:** Outbox relay reliability, worker retry/dead-letter behavior, expired hold cleanup job, authorized vs unauthorized Socket.IO room joins.

### F. Frontend Engineering Architecture
- **Current Implementation:** `frontend/src/App.tsx` eagerly imports all 13 pages (`~422 kB` single JS chunk observed in Vite build). Pages manage server data manually with `useState`/`useEffect` and raw `apiFetch` calls (`frontend/src/api/client.ts`). No Error Boundary, TanStack Query, Zustand, or React Hook Form exists.
- **Problems:** Redundant loading/error boilerplate across pages, no shared server-state cache or background revalidation, no route-level code splitting, and no global Error Boundary fallback.
- **Why It Matters:** Larger teams and high-traffic flows (real-time seats + checkout recovery) require predictable server-state caching, clean form validation, and resilient error recovery.
- **Proposed Solution:** Reorganize into `frontend/src/features/<feature>/`, introduce `React.lazy` + `Suspense` per route, add Error Boundaries, adopt TanStack Query (server state), Zustand (auth/theme/checkout UI state), and React Hook Form + Zod.
- **Files Affected:** `frontend/src/App.tsx`, `frontend/src/api/`, `frontend/src/features/**`, `frontend/package.json`.
- **Testing Requirements:** Vitest component/journey tests with `QueryClientProvider`, Playwright E2E checkout & real-time seat tests.

### G. DevOps, CI/CD, Testing Depth & Observability
- **Current Implementation:** Backend tests (`Jest + Supertest`) and frontend tests (`Vitest`) run manually; `errorHandler.ts` logs via `console.error`. No `Dockerfile`, `docker-compose.yml`, `.github/workflows/`, ESLint, Playwright, k6, Prometheus, Grafana, OpenTelemetry, or Sentry exists.
- **Problems:** No automated PR quality gates, no reproducible local container stack (Postgres + Redis + API + Worker + Frontend), and no production latency/error/queue observability.
- **Why It Matters:** Senior-grade deployments require automated CI verification, reproducible containers, load-tested concurrency proof (`k6`), and measurable SLOs.
- **Proposed Solution:** Add multi-stage Dockerfiles + `docker-compose.yml`, GitHub Actions CI pipeline, Pino structured logs, Sentry, OpenTelemetry, Prometheus `/metrics` + Grafana dashboard, Playwright E2E, and `k6` flash-sale load tests.
- **Files Affected:** Root `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `.github/workflows/ci.yml`, `backend/src/infrastructure/observability/`, `tests/e2e/`, `tests/load/`.
- **Testing Requirements:** CI green on lint, typecheck, unit, integration, E2E, and build; `k6` 0-oversell report under flash-sale load.
