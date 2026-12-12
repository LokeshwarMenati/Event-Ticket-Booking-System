# EVENTORA — Event Discovery & Ticket Booking Platform

Eventora is a full-stack Event Discovery and Ticket Booking System built with **Node.js, TypeScript, Express, Prisma ORM, PostgreSQL, React, Vite, and Tailwind CSS**, following strict **Test-Driven Development (Red-Green-Refactor)** and clean layered architecture.

### Live Deployed Application (Vercel + Neon PostgreSQL)
- **Live Frontend:** https://eventora-platform-pied.vercel.app
- **Live Backend API:** https://eventora-api-livid.vercel.app/api/health

---

## Architecture

Backend follows a 4-layer separation of concerns:

```text
Routes -> Controllers -> Services -> Repositories -> PostgreSQL (Prisma)
```

- **Routes:** Express routers, JWT `authenticate` / RBAC `authorize` guards, and Zod `validate` middleware.
- **Controllers:** Parse validated HTTP inputs, invoke services, and return consistent JSON responses.
- **Services:** Domain rules, ownership checks, atomic `prisma.$transaction` booking/cancellation logic, offer pricing snapshots, and deduplicated notifications.
- **Repositories:** Prisma queries isolated from HTTP/business logic.
- **Error Contract:** Centralized `errorHandler` formats all errors as:
  ```json
  {
    "error": {
      "code": "ERROR_CODE",
      "message": "Readable error message"
    }
  }
  ```

---

## Technology Stack

- **Backend:** Node.js, TypeScript, Express.js, Prisma ORM, PostgreSQL, JWT (`jsonwebtoken`), `bcryptjs`, Zod, Helmet, Jest, Supertest.
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router, Framer Motion, Lucide Icons, `qrcode.react`, Vitest, React Testing Library.

---

## Setup & Running Locally

### 1. Environment Configuration
Copy the example environment files and configure your PostgreSQL URLs and secrets:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

In `backend/.env`, set:
- `DATABASE_URL` — PostgreSQL connection string for the application
- `TEST_DATABASE_URL` — Isolated PostgreSQL database/branch for Jest integration tests
- `JWT_SECRET` — Secure random string (32+ chars)

### 2. Backend Setup
```bash
cd backend
npm install
npx prisma generate
npx prisma migrate dev
npx prisma db seed
npm run dev
```
The API server starts on `http://localhost:5000`.

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
The SPA starts on `http://localhost:5173`.

---

## API Documentation

### Auth & Profile
- `POST /api/auth/register` — Register a `USER` account (returns user + JWT)
- `POST /api/auth/login` — Login (returns user + JWT)
- `GET /api/auth/me` — Get authenticated user profile
- `PUT /api/auth/me` — Update display name

### Events (Protected)
- `GET /api/events` — List upcoming events (`dateTime > now`)
- `GET /api/events/search` — Filter by `name`/`q`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`, `availableOnly`, `sortBy` (`date_asc`, `date_desc`, `price_asc`, `price_desc`)
- `GET /api/events/:id` — Event details, active offers, wishlist & subscription state
- `POST /api/events` — Create event (`ADMIN`)
- `PUT /api/events/:id` — Update event (`ADMIN`, notifies confirmed ticket holders)
- `DELETE /api/events/:id` — Delete event (`ADMIN`, rejects if bookings exist)
- `POST /api/events/:id/add-seats` — Add seats (`ADMIN`, triggers restock alerts)

### Bookings & Cancellation (Protected)
- `POST /api/events/:id/book` — Book tickets (`{ tickets, seatNumbers?, offerId?, attendeeName?, attendeeEmail?, attendeePhone? }`) inside an atomic transaction
- `GET /api/bookings/me` — Logged-in user's bookings
- `POST /api/bookings/:id/cancel` — Cancel own booking before event starts & restore seats

### Eventora Features (Protected)
- **Offers:** `GET /api/offers`, `GET /api/admin/offers`, `POST /api/admin/offers`, `PUT /api/admin/offers/:id`, `PATCH /api/admin/offers/:id/toggle`
- **Wishlist:** `GET /api/wishlist`, `POST /api/wishlist/:eventId`, `DELETE /api/wishlist/:eventId`
- **Availability Alerts:** `POST /api/events/:id/subscribe`, `DELETE /api/events/:id/subscribe`, `GET /api/subscriptions/me`
- **Notifications:** `GET /api/notifications`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`
- **Admin Stats:** `GET /api/admin/stats` (`ADMIN`)

---

## Testing

### Backend Integration & Concurrency Tests (Jest + Supertest + PostgreSQL)
```bash
cd backend
npm test
```

### Frontend Journey Tests (Vitest + React Testing Library)
```bash
cd frontend
npm test
```

See [docs/test-report.md](docs/test-report.md) for the full observed test report.

---

## Known Limitations
- Digital tickets generate a real `bookingReference` and scannable QR payload linked to the PostgreSQL booking record, but physical venue gate-scanner validation is not implemented.
- Screenshots should be captured from the live running UI and placed in `docs/screenshots/`.

---

## My AI Usage

- **AI Tools Used:** Antigravity (Gemini) AI coding assistant.
- **How AI Was Used:**
  - Assisted in analyzing the Incubyte assessment requirements and structuring the layered backend architecture (`Routes -> Controllers -> Services -> Repositories`) and Prisma schema.
  - Guided strict Red-Green-Refactor TDD cycles by writing failing Jest/Supertest and Vitest tests first before implementing features.
  - Helped design atomic PostgreSQL conditional updates inside `prisma.$transaction` to prevent overbooking under concurrent requests and double-cancellation bugs.
  - Generated initial React + Tailwind component scaffolding and TypeScript API client boilerplate, which were verified with Vitest and `tsc`.
- **Reflection:** Using AI in structured small steps accelerated boilerplate and test-case coverage (including concurrency edge cases and transaction timeout tuning against remote Neon PostgreSQL), while requiring careful verification of every business rule, error code, and security boundary.
