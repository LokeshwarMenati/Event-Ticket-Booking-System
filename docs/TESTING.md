# Eventora — Testing Strategy & Commands

Eventora follows **Test-Driven Development (RED -> GREEN -> REFACTOR)** across unit, integration, concurrency, UI journey, E2E, and load layers.

## 1. Backend Unit Tests (Jest)

Located in `backend/tests/unit/`:
- `bookingStateMachine.test.ts` — Verifies allowed & rejected booking lifecycle state transitions.
- `paymentStateMachine.test.ts` — Verifies payment state machine transitions (including rejecting ghost captures from `FAILED`).
- `observabilityMetrics.test.ts` — Verifies Prometheus `/metrics` endpoint text exposition and registered counters/histograms.

## 2. Backend Integration & Concurrency Tests (Jest + Supertest + Neon PostgreSQL Test Branch)

Located in `backend/tests/integration/` (uses `TEST_DATABASE_URL`, truncated before every test):
- `auth.test.ts` — Health check, user registration, privilege-escalation guard, login, JWT/RBAC, profile update.
- `securityAuth.test.ts` — HttpOnly refresh cookies, CSRF double-submit guard, refresh rotation, reuse detection revoking token families, logout, password reset, email verification, and login rate limiting.
- `events.test.ts` — Admin CRUD, upcoming filter, price/date/category/venue search filters, error contracts.
- `bookings.test.ts` — Atomic booking, validation, overbooking concurrency via `Promise.all`, seat restoration on cancellation, double-cancel guard, SMTP check.
- `seatHoldsAndIdempotency.test.ts` — Concurrent 5-minute seat-hold race, automatic stale hold expiry restoring inventory, hold confirmation to normalized `Ticket` rows, and `Idempotency-Key` replay & mismatch rejection.
- `payments.test.ts` — Server-side price authority ignoring client-tampered amounts, HMAC signature verification, signed webhook deduplication, browser disconnect status recovery, payment failure seat release, and automatic refund creation on paid booking cancellation.
- `outboxAndWorkers.test.ts` — Transactional `OutboxEvent` persistence on booking/offer creation, outbox processing to `PROCESSED`, exponential backoff retry, and `DEAD_LETTER` exhaustion.
- `realtimeSocket.test.ts` — Socket.IO JWT handshake rejection/acceptance, user-room isolation, and non-PII seat availability broadcasts.
- `eventoraFeatures.test.ts` — Offers, wishlist, restock alerts without over-notifying, notification center read/unread state.

Run all backend tests:
```bash
cd backend
npm test
```

## 3. Frontend Component & Journey Tests (Vitest + React Testing Library)

Located in `frontend/tests/AppJourneys.test.tsx`:
- Login form submission and authentication flow
- Upcoming vs Sold-Out booking button states
- Non-admin `/admin` route protection
- Dark/light theme toggle & persistence

Run frontend tests:
```bash
cd frontend
npm test
```

## 4. End-to-End (Playwright) & Load Testing (k6)

- **Playwright E2E (`tests/e2e/bookingFlow.spec.ts`):** Requires running frontend + backend servers (`npx playwright test`).
- **k6 Flash-Sale Concurrency (`tests/load/flash-sale.js`):** Requires `k6` CLI plus `K6_TOKEN` and `K6_EVENT_ID` environment variables.
