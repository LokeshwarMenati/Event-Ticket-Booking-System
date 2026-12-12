# Eventora Test Report

## Backend Integration & Concurrency Suite (Jest + Supertest + Neon PostgreSQL `test` branch)

Command: `cd backend && npm test` (`jest --runInBand`)

| Suite | Tests | Status | Key Coverage |
|---|---:|---|---|
| `tests/integration/auth.test.ts` | 9 | Passed | Health check, register, role-escalation prevention, duplicate email `409`, validation `400`, login, wrong password `401`, `/auth/me` protection & update |
| `tests/integration/events.test.ts` | 10 | Passed | Admin event creation, category normalization, unique `eventCode` `409`, non-admin `403`, protected `GET /api/events` `401`, upcoming sorting, multi-filter search, `availableOnly` & `sortBy` options, `YYYY-MM-DD` date-range search, invalid range `400`, update & delete |
| `tests/integration/bookings.test.ts` | 9 | Passed | Atomic booking, `bookingReference`, price snapshot preservation, invalid ticket counts, insufficient seats `409`, past event `400`, **6-way `Promise.all` concurrency test**, admin `add-seats`, ownership-enforced cancel, double-cancel `409`, past-event cancel `400`, owner-only `POST /api/bookings/:id/email` |
| `tests/integration/eventoraFeatures.test.ts` | 3 | Passed | Admin offers + active offer discount snapshot + deactivated offer rejection, per-user wishlist CRUD, sold-out "Notify Me" alert + restock deduplication + read/unread notifications |
| **Total Backend** | **31** | **31 Passed (100%)** | **4 / 4 Suites Passed** |

---

## Frontend Suite (Vitest + React Testing Library)

Command: `cd frontend && npm test` (`vitest run`)

| Suite | Tests | Status | Key Coverage |
|---|---:|---|---|
| `tests/AppJourneys.test.tsx` | 4 | Passed | Login form submission & JWT storage, sold-out vs available "Book" button state, non-admin `/admin` route guard, dark/light theme toggle & persistence |
| **Total Frontend** | **4** | **4 Passed (100%)** | **1 / 1 Suite Passed** |

## Build Verification
- `backend`: `npm run build` (`tsc`) — exited `0`.
- `frontend`: `npm run build` (`tsc -b && vite build`) — exited `0`.
