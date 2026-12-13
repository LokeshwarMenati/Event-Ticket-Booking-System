# Eventora — Architecture Decision Log (ADR Summary)

| ID | Decision | Alternative Considered | Rationale & Trade-Off |
|---|---|---|---|
| ADR-01 | **Modular Monolith over Microservices** | Separate Auth, Booking, Payment services | Preserves atomic PostgreSQL transactions across holds, bookings, tickets, payments, and outbox events without distributed 2PC sagas, while keeping clean internal module boundaries. |
| ADR-02 | **PostgreSQL Source of Truth (Never Redis)** | Redis Lua locks as primary seat inventory | Prevents split-brain overselling if Redis restarts or evicts keys; Redis acts strictly as an optional cache/BullMQ transport layer with DB fallback. |
| ADR-03 | **Partial Unique Indexes on Active Seat Claims** | Application-only `SELECT` conflict check | `CREATE UNIQUE INDEX ... WHERE is_active = true` guarantees database-engine exclusivity on `seat_hold_items` and `booking_items` while allowing cancelled/expired seats to become bookable again. |
| ADR-04 | **Transactional Outbox + Optional BullMQ** | Direct Redis push after DB commit | Prevents lost offer/email notifications if Redis is temporarily unreachable or unset on Vercel/local dev; `worker.ts` relays pending outbox rows with exponential backoff and `DEAD_LETTER`. |
| ADR-05 | **HttpOnly Refresh Cookies + Double-Submit CSRF** | Long-lived access JWT in `localStorage` | Limits access token exposure to 15 minutes (`JWT_ACCESS_EXPIRES_IN`), enables token family reuse detection and explicit session revocation. |
| ADR-06 | **Razorpay Test Adapter + HMAC Sandbox Gateway** | Returning dummy `paid: true` flags | Never trusts client-supplied amounts; verifies callbacks and webhooks via real HMAC-SHA256 + `timingSafeEqual` without activating live financial credentials. |
| ADR-07 | **Lazy Seat Row Materialization** | Eagerly seeding 50,000 `Seat` rows on every `POST /api/events` | Keeps event creation sub-50ms against remote Neon Postgres while dynamically creating normalized `Seat` rows with unique locks whenever seat maps or holds reference them. |
| ADR-08 | **Client Route Code Splitting + Split State** | Single Vite bundle + ad-hoc `useState` fetches | React `lazy`/`Suspense` shrinks initial JS load, TanStack Query standardizes server caching, and Zustand holds lightweight UI/checkout state. |
