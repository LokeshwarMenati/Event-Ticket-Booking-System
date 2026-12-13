import { Counter, Histogram, Registry, collectDefaultMetrics } from 'prom-client';

export const metricsRegistry = new Registry();

if (process.env.NODE_ENV !== 'test') {
  collectDefaultMetrics({ register: metricsRegistry, prefix: 'eventora_' });
}

export const httpRequestDurationSeconds = new Histogram({
  name: 'eventora_http_request_duration_seconds',
  help: 'HTTP request latency in seconds',
  labelNames: ['method', 'route', 'status_code'] as const,
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [metricsRegistry],
});

export const httpRequestsTotal = new Counter({
  name: 'eventora_http_requests_total',
  help: 'Total HTTP requests processed',
  labelNames: ['method', 'route', 'status_code'] as const,
  registers: [metricsRegistry],
});

export const bookingOutcomeTotal = new Counter({
  name: 'eventora_booking_outcomes_total',
  help: 'Business metric tracking booking outcomes',
  labelNames: ['outcome'] as const,
  registers: [metricsRegistry],
});

export const paymentOutcomeTotal = new Counter({
  name: 'eventora_payment_outcomes_total',
  help: 'Business metric tracking payment captures, failures, and refunds',
  labelNames: ['provider', 'outcome'] as const,
  registers: [metricsRegistry],
});

export const seatHoldExpirationTotal = new Counter({
  name: 'eventora_seat_hold_expirations_total',
  help: 'Total seat holds automatically expired',
  registers: [metricsRegistry],
});
