# Eventora — Security Architecture & Controls

## Implemented Security Controls

1. **Short-Lived JWT Access Tokens & Rotating Refresh Tokens**
   - Access tokens default to `15m` (`JWT_ACCESS_EXPIRES_IN`).
   - Long-lived opaque refresh tokens are stored as SHA-256 hashes in `refresh_tokens` linked to `sessions`, delivered via `httpOnly`, `sameSite=lax` (or `strict`/`none` per environment) cookies (`eventora_refresh`).
   - Every `/api/auth/refresh` rotates the refresh token within a `familyId`. If a rotated or revoked token is replayed while the session is active, Eventora revokes the entire token family + session immediately and records `REFRESH_TOKEN_REUSE_DETECTED` in `audit_logs`.

2. **CSRF Double-Submit Protection**
   - Cookie-backed auth mutations (`/api/auth/refresh`, `/api/auth/logout`) require the `x-csrf-token` header matching the `eventora_csrf` cookie when `eventora_refresh` is present (`backend/src/middleware/csrf.ts`).

3. **Brute-Force Protection & Rate Limiting**
   - `authRateLimiter`: limits auth endpoints to 5 requests per minute (`429 RATE_LIMIT_EXCEEDED`).
   - `apiRateLimiter`: limits `/api` traffic to 120 requests per minute.

4. **Strict RBAC & Ownership Enforcement (IDOR Prevention)**
   - Public registration always assigns `Role.USER`.
   - Admin endpoints enforce `authorize(Role.ADMIN)`.
   - Holds, bookings, payments, tickets, wishlist, and notifications filter/assert `resource.userId === req.user.id`.

5. **Payment & Webhook Integrity**
   - Payment order amounts are computed strictly from DB `Event.ticketPrice` + validated `Offer.discountPercent` inside a PostgreSQL transaction.
   - Callback signatures (`POST /api/payments/verify`) and raw-body webhooks (`POST /api/payments/webhooks`) are verified using HMAC-SHA256 + `crypto.timingSafeEqual`.

6. **HTTP Headers, CSP, CORS & Audit Logging**
   - `helmet` configures strict Content Security Policy directives (`defaultSrc: ['self']`, `scriptSrc: ['self']`, etc.).
   - CORS enforces allowlisted origins from `CORS_ORIGIN`.
   - `Pino` redacts authorization headers, cookies, tokens, and passwords in logs.
   - `AuditLog` records auth failures, token reuse, seat holds, bookings, cancellations, and refunds.

## Known Security Gaps / Future Production Enhancements

- Password reset / email verification token delivery returns tokens only in test/non-SMTP logging unless an external SMTP/ESP provider is configured.
- In-memory rate limiter state applies per API process; multi-instance deployments should attach a Redis `rate-limit-redis` store using `REDIS_URL`.
- Real payment gateways require explicit sandbox/production gateway keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`).
