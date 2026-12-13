# EVENTORA — Production-Grade Event Discovery & Ticket Booking Platform

Eventora is a full-stack Event Discovery and Ticket Booking System built with **Node.js, TypeScript, Express, Prisma ORM, PostgreSQL (Neon), Redis/BullMQ (optional with DB outbox fallback), Socket.IO, React 18, Vite, TanStack Query, Zustand, and Tailwind CSS**, developed with **Test-Driven Development (Red-Green-Refactor)**.

### Live Deployed Application (Vercel + Neon PostgreSQL)
- **Live Frontend:** https://eventora-platform-pied.vercel.app
- **Live Backend API:** https://eventora-api-livid.vercel.app/api/health

---

## Core Architecture

```text
Routes -> Middleware (JWT, RBAC, CSRF, Zod) -> Controllers -> Services -> Domain State Machines / Repositories -> PostgreSQL
```

- **Inventory & Booking Engine:** Database-backed 5-minute temporary seat holds (`SeatHold`), atomic conditional decrements, PostgreSQL partial unique indexes on active seat assignments, `Idempotency-Key` request deduplication, normalized `Ticket` records with QR payloads, and full booking lifecycle state machine (`PENDING -> RESERVED -> PAYMENT_PENDING -> CONFIRMED` plus `PAYMENT_FAILED`, `RESERVATION_EXPIRED`, `CANCELLED`, `REFUND_PENDING`, `REFUNDED`).
- **Payments & Webhooks:** Server-side price calculation (`Decimal(10,2)`), `HMAC_SANDBOX` & Razorpay test adapter with `HMAC-SHA256` signature verification, webhook deduplication (`payment_webhook_events`), disconnect status recovery, and automatic refunds on paid booking cancellations.
- **Security:** Short-lived access JWT (`15m`), `httpOnly` rotating refresh cookies with family reuse detection, double-submit CSRF protection, login rate limiting, Helmet strict CSP, Zod validation, and `AuditLog`.
- **Reliability & Real-Time:** Transactional `OutboxEvent` relay (`FAILED` exponential backoff -> `DEAD_LETTER`), standalone worker (`src/workers/worker.ts`) with BullMQ/Redis support, and JWT-authenticated Socket.IO rooms (`event:<id>`, `user:<id>`).
- **Observability:** Structured redacted Pino logging, Prometheus `/metrics`, OpenTelemetry span helper, optional Sentry capture (`SENTRY_DSN`), and Grafana dashboard provisioning (`monitoring/grafana/`).

---

## Documentation Index

- [System Architecture](docs/ARCHITECTURE.md)
- [Database Design & Integrity](docs/DATABASE_DESIGN.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Security Controls](docs/SECURITY.md)
- [Deployment & Docker Guide](docs/DEPLOYMENT.md)
- [Testing Strategy & Suites](docs/TESTING.md)
- [Architecture Decision Log](docs/DECISION_LOG.md)

---

## Quick Start (Local Development)

1. Configure `backend/.env` (`DATABASE_URL`, `TEST_DATABASE_URL`, `JWT_SECRET`, `PAYMENT_WEBHOOK_SECRET`, `CORS_ORIGIN`) and `frontend/.env` (`VITE_API_BASE_URL`).
2. Start Backend & Run Migrations:
   ```bash
   cd backend
   npm install
   npx prisma generate
   npx prisma migrate deploy
   npm run dev
   ```
3. (Optional) Start Background Worker:
   ```bash
   cd backend
   npm run worker
   ```
4. Start Frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
5. Or run the full containerized stack (`Postgres`, `Redis`, `API`, `Worker`, `Frontend`, `Prometheus`, `Grafana`):
   ```bash
   docker compose up --build
   ```

---

## Testing

```bash
# Backend unit, integration & concurrency suites (Jest + Supertest + Neon TEST_DATABASE_URL)
cd backend && npm test

# Frontend component & user journey tests (Vitest + React Testing Library)
cd frontend && npm test
```

---

## Known Limitations
- Digital tickets generate real persisted `bookingReference`, `ticketCode`, and QR payloads connected to PostgreSQL, but physical venue gate-scanner validation is not implemented.
- External services not installed on this local machine (`Docker`, `Redis`, `k6`, and Playwright browser binaries) provide tested configuration/scripts for CI/Docker environments rather than live local container execution here.
- Password reset / email verification token endpoints log or return tokens directly only outside SMTP-configured environments unless real SMTP credentials are provided.

---

## My AI Usage

- **AI Tools Used:** Antigravity (Gemini) AI coding assistant.
- **How AI Was Used:**
  - Audited the initial codebase and structured the modular monolith upgrade docs (`ARCHITECTURE_AUDIT.md`, `TARGET_ARCHITECTURE.md`, `IMPLEMENTATION_ROADMAP.md`, `TECHNICAL_DECISIONS.md`).
  - Guided strict Red-Green-Refactor TDD cycles across authentication hardening, 5-minute seat holds, idempotency keys, payment webhook deduplication, transactional outbox retries, and Socket.IO room authorization.
  - Designed PostgreSQL partial unique indexes, state machine invariants (`bookingStateMachine.ts`, `paymentStateMachine.ts`), and Grafana/Prometheus observability integrations.
  - Upgraded the React frontend with TanStack Query, Zustand stores, React Hook Form + Zod, code splitting, and silent refresh handling.
- **Reflection:** Executing changes incrementally with automated integration tests against real PostgreSQL caught subtle concurrency and lifecycle bugs early (such as duplicate refresh-reuse alerts on already-revoked sessions and ensuring `FAILED` payments cannot directly transition to `CAPTURED`). Every architecture claim was validated against live code and executed test runs.
