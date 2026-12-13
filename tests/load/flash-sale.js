import http from 'k6/http';
import { check, sleep } from 'k6';

/**
 * Flash-sale concurrency load test for Eventora Booking & Hold Engine.
 * Verifies zero overbooking (no 5xx errors; only 201 Created or 409 Seats Unavailable).
 *
 * Usage:
 *   K6_BASE_URL=http://localhost:5000/api \
 *   K6_TOKEN=<user_jwt> \
 *   K6_EVENT_ID=<event_uuid> \
 *   k6 run tests/load/flash-sale.js
 */
export const options = {
  scenarios: {
    flash_sale_rush: {
      executor: 'ramping-vus',
      startVUs: 1,
      stages: [
        { duration: '10s', target: 25 },
        { duration: '20s', target: 50 },
        { duration: '10s', target: 0 },
      ],
      gracefulRampDown: '5s',
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<500'],
    checks: ['rate>0.99'],
  },
};

export default function () {
  const baseUrl = __ENV.K6_BASE_URL || 'http://localhost:5000/api';
  const token = __ENV.K6_TOKEN;
  const eventId = __ENV.K6_EVENT_ID;

  if (!token || !eventId) {
    throw new Error('Set K6_TOKEN and K6_EVENT_ID before running k6 flash-sale test.');
  }

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    'Idempotency-Key': `k6-${__VU}-${__ITER}`,
  };

  const holdRes = http.post(
    `${baseUrl}/events/${eventId}/holds`,
    JSON.stringify({ tickets: 1 }),
    { headers }
  );

  check(holdRes, {
    'hold status is 201 or 409 (never 5xx)': (r) => r.status === 201 || r.status === 409,
  });

  if (holdRes.status === 201) {
    const holdId = holdRes.json('hold.id');
    const confirmRes = http.post(
      `${baseUrl}/holds/${holdId}/confirm`,
      JSON.stringify({}),
      { headers }
    );
    check(confirmRes, {
      'confirm status is 201 or 409': (r) => r.status === 201 || r.status === 409,
    });
  }

  sleep(0.2);
}
