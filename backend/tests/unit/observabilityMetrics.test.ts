import request from 'supertest';
import app from '../../src/app';

describe('Observability: Prometheus /metrics Endpoint', () => {
  it('exposes Prometheus text exposition format with HTTP and domain metrics', async () => {
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/plain/);
    expect(res.text).toContain('eventora_http_requests_total');
    expect(res.text).toContain('eventora_http_request_duration_seconds');
    expect(res.text).toContain('eventora_booking_outcomes_total');
    expect(res.text).toContain('eventora_payment_outcomes_total');
    expect(res.text).toContain('eventora_seat_hold_expirations_total');
  });
});
