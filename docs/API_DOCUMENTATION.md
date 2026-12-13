# Eventora — API Documentation

Base URL (local): `http://localhost:5000/api`  
Error Envelope: `{ "error": { "code": "ERROR_CODE", "message": "Human readable message" } }`

## Health & Observability

- `GET /api/health` — Checks PostgreSQL connectivity (`200 { status: "ok", database: "connected" }`)
- `GET /metrics` — Prometheus exposition endpoint (request rate, latency histogram, booking/payment/hold counters)

## Authentication & Security (`/api/auth`)

- `POST /api/auth/register` — Public registration (always `USER`), issues short-lived access JWT + HttpOnly `eventora_refresh` + `eventora_csrf` cookies
- `POST /api/auth/login` — Rate-limited login; sets rotating refresh & CSRF cookies
- `POST /api/auth/refresh` — Validates `eventora_refresh` cookie + `x-csrf-token` header; rotates refresh token and detects family reuse (`401 REFRESH_TOKEN_REUSE_DETECTED`)
- `POST /api/auth/logout` — Revokes active session (CSRF protected when cookie present)
- `POST /api/auth/forgot-password` / `POST /api/auth/reset-password` — One-time hashed password reset flow
- `POST /api/auth/verify-email/request` / `POST /api/auth/verify-email` — One-time hashed email verification flow
- `GET /api/auth/me` & `PUT /api/auth/me` — Authenticated user profile

## Events & Venues (`/api/events`, `/api/venues`) — Authenticated

- `GET /api/events` — List upcoming events (`dateTime > now`)
- `GET /api/events/search` — Filter by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`, `availableOnly`, `sortBy`
- `GET /api/events/:id` — Event details, active offers, `bookedSeats`, `heldSeats`, wishlist/subscription state
- `POST /api/events` (`ADMIN`), `PUT /api/events/:id` (`ADMIN`), `DELETE /api/events/:id` (`ADMIN`), `POST /api/events/:id/add-seats` (`ADMIN`)
- `GET /api/venues` & `POST /api/venues` (`ADMIN`)

## Seat Holds, Bookings & Tickets

- `POST /api/events/:id/holds` — Atomically create a 5-minute `SeatHold` (`{ seatLabels?, tickets? }`)
- `GET /api/holds/me`, `GET /api/holds/:holdId`, `DELETE /api/holds/:holdId` (release hold), `POST /api/holds/:holdId/confirm` (accepts `Idempotency-Key` header)
- `POST /api/events/:id/book` — Direct atomic booking (`{ tickets, seatNumbers?, offerId?, attendeeName?, attendeeEmail?, attendeePhone? }`), supports `Idempotency-Key`
- `GET /api/bookings/me`, `POST /api/bookings/:id/cancel`, `POST /api/bookings/:id/email`
- `GET /api/tickets/me` — Normalized issued tickets + QR payloads

## Payments & Webhooks (`/api/payments`)

- `POST /api/payments/orders` — Creates `PAYMENT_PENDING` booking + `CREATED` payment order from `holdId`; computes price strictly server-side
- `POST /api/payments/verify` — Verifies HMAC-SHA256 payment callback signature and confirms booking/tickets idempotently
- `GET /api/payments/:orderId/status` — Owner-scoped status check for browser disconnect recovery
- `POST /api/payments/webhooks` — Raw-body HMAC-SHA256 verified webhook handler (`payment.captured`, `payment.failed`) deduplicated via `payment_webhook_events.event_id`

## Offers, Wishlist, Subscriptions, Notifications & Admin

- `GET /api/offers`, `GET /api/admin/offers` (`ADMIN`), `POST /api/admin/offers` (`ADMIN`), `PATCH /api/admin/offers/:id/toggle` (`ADMIN`)
- `GET /api/wishlist`, `POST /api/wishlist/:eventId`, `DELETE /api/wishlist/:eventId`
- `POST /api/events/:id/subscribe`, `DELETE /api/events/:id/subscribe`, `GET /api/subscriptions/me`
- `GET /api/notifications`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`
- `GET /api/admin/stats` (`ADMIN`) — Live aggregate analytics from PostgreSQL
