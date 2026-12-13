# Eventora — Database Design & Data Integrity

Database Engine: **PostgreSQL 16 (Neon Serverless)** accessed via **Prisma ORM** (`backend/prisma/schema.prisma`).

## Core Domain Models & Relationships

| Model | Purpose | Key Constraints & Indexes |
|---|---|---|
| `User` | Accounts (`USER` / `ADMIN`), `emailVerified` flag | `@unique email` |
| `Session` & `RefreshToken` | Stateful session tracking + refresh rotation families | `@unique tokenHash`, `@@index([familyId])` |
| `PasswordResetToken` & `EmailVerificationToken` | One-time SHA-256 hashed lifecycle tokens | `@unique tokenHash` |
| `AuditLog` | Security, auth, seat-hold, booking, payment & refund audit trail | `@@index([userId, createdAt])`, `@@index([action, createdAt])` |
| `Venue` | Normalized physical venue catalog (`name`, `city`, `totalCapacity`) | `@@unique([name, city])` |
| `Event` | Ticketed events with `ticketPrice` (`Decimal(10,2)`), `availableSeats`, `totalSeats` | `@@unique eventCode`, CHECK `available_seats >= 0`, CHECK `available_seats <= total_seats` |
| `Seat` | Per-event normalized seat row (`AVAILABLE`, `HELD`, `BOOKED`, `BLOCKED`) | `@@unique([eventId, label])`, `@@index([eventId, status])` |
| `SeatHold` & `SeatHoldItem` | 5-minute TTL reservations with atomic expiration | Partial unique index `(event_id, seat_id) WHERE is_active = true` |
| `Booking` & `BookingItem` | Bookings supporting full state machine + price snapshots | `@@unique bookingReference`, Partial unique index `(event_id, seat_id) WHERE seat_id IS NOT NULL AND is_active = true` |
| `Ticket` | Individual issued digital tickets (`VALID`, `CANCELLED`, `USED`) + QR JSON payload | `@unique ticketCode`, `@unique bookingItemId` |
| `IdempotencyKey` | User+scope request deduplication snapshots | `@@unique([userId, scope, key])` |
| `Payment`, `Refund`, `PaymentWebhookEvent` | Authoritative server-calculated orders, refunds, and deduplicated webhooks | `@unique providerOrderId`, `@unique providerPaymentId`, `@unique eventId` |
| `OutboxEvent` | Durable transactional outbox (`PENDING`, `PROCESSING`, `PROCESSED`, `FAILED`, `DEAD_LETTER`) | `@@index([status, nextAttemptAt])` |

## Concurrency & Financial Integrity Guarantees

1. **No Redis Source of Truth:** Inventory mutations (`available_seats`, `Seat.status`, `SeatHold`) happen strictly inside ACID PostgreSQL transactions.
2. **Database Check Constraints & Partial Unique Indexes:** Even if application checks were bypassed, PostgreSQL rejects `available_seats < 0`, `available_seats > total_seats`, and duplicate active holds/bookings on the same `(event_id, seat_id)`.
3. **Decimal Arithmetic:** Ticket prices, discounted totals, payments, and refunds use `Prisma.Decimal` / PostgreSQL `DECIMAL(10,2)` rather than binary floating-point math.
4. **Immutable Price Snapshots:** Bookings snapshot `unitPriceSnapshot`, `discountPercentSnapshot`, and `totalPrice` at reservation/booking creation time.
