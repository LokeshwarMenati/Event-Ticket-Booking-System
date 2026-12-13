import '../helpers/db';
import crypto from 'crypto';
import request from 'supertest';
import app from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { createTestUser, resetDatabase, testPrisma } from '../helpers/db';

jest.setTimeout(40000);

function signHmac(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

async function loginAs(email: string, password = 'Password123!') {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.token as string;
}

describe('Phase 5: Payment Orders, Server-Side Pricing, Webhooks & Refunds', () => {
  const secret =
    process.env.PAYMENT_WEBHOOK_SECRET || 'test-webhook-secret-min-32-chars';

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await Promise.all([testPrisma.$disconnect(), prisma.$disconnect()]);
  });

  it('computes authoritative order amount server-side, verifies HMAC signature, and supports disconnect recovery + refund on cancel', async () => {
    const { user } = await createTestUser({ email: 'pay1@test.com' });
    const token = await loginAs(user.email);

    const event = await testPrisma.event.create({
      data: {
        eventCode: 'PAY-1',
        name: 'Payment Rock Show',
        venue: 'Arena',
        category: 'CONCERT',
        dateTime: new Date(Date.now() + 86400000),
        ticketPrice: 1500,
        availableSeats: 10,
        totalSeats: 10,
      },
    });

    const holdRes = await request(app)
      .post(`/api/events/${event.id}/holds`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seatLabels: ['A1', 'A2'] });
    expect(holdRes.status).toBe(201);

    // Even if client tampers with amount in payload, backend MUST compute 1500 * 2 = 3000.00
    const orderRes = await request(app)
      .post('/api/payments/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        holdId: holdRes.body.hold.id,
        tamperedAmount: 1,
        attendeeName: 'Pay User',
      });
    expect(orderRes.status).toBe(201);
    expect(Number(orderRes.body.payment.amount)).toBe(3000);
    expect(orderRes.body.payment.status).toBe('CREATED');
    expect(orderRes.body.booking.status).toBe('PAYMENT_PENDING');

    const { providerOrderId } = orderRes.body.payment;

    // Invalid signature must fail cleanly without confirming booking
    const badVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({
        bookingId: orderRes.body.booking.id,
        providerOrderId,
        providerPaymentId: 'pay_test_001',
        signature: 'deadbeef',
      });
    expect(badVerify.status).toBe(401);
    expect(badVerify.body.error.code).toBe('PAYMENT_SIGNATURE_INVALID');

    // Simulate browser disconnect after payment captured via signed server-to-server webhook
    const webhookBody = JSON.stringify({
      eventId: 'evt_wh_001',
      eventType: 'payment.captured',
      providerOrderId,
      providerPaymentId: 'pay_test_001',
    });
    const whSig = signHmac(webhookBody, secret);

    const whRes = await request(app)
      .post('/api/payments/webhooks')
      .set('Content-Type', 'application/json')
      .set('x-eventora-signature', whSig)
      .send(webhookBody);
    expect(whRes.status).toBe(200);
    expect(whRes.body.processed).toBe(true);

    // Duplicate webhook with same eventId must be deduplicated cleanly
    const dupWh = await request(app)
      .post('/api/payments/webhooks')
      .set('Content-Type', 'application/json')
      .set('x-eventora-signature', whSig)
      .send(webhookBody);
    expect(dupWh.status).toBe(200);
    expect(dupWh.body.deduplicated).toBe(true);

    // Browser reconnect checks status endpoint -> recovers confirmed booking & issued tickets
    const statusRes = await request(app)
      .get(`/api/payments/${providerOrderId}/status`)
      .set('Authorization', `Bearer ${token}`);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.payment.status).toBe('CAPTURED');
    expect(statusRes.body.booking.status).toBe('CONFIRMED');

    // Cancelling a paid booking initiates refund and restores seats
    const cancelRes = await request(app)
      .post(`/api/bookings/${orderRes.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('REFUNDED');

    const refunds = await testPrisma.refund.findMany({
      where: { bookingId: orderRes.body.booking.id },
    });
    expect(refunds).toHaveLength(1);
    expect(Number(refunds[0].amount)).toBe(3000);
    expect(refunds[0].status).toBe('PROCESSED');

    const updatedEvent = await testPrisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.availableSeats).toBe(10);
  });

  it('rejects tampered webhook signature and releases seats when payment.failed webhook arrives', async () => {
    const { user } = await createTestUser({ email: 'payfail@test.com' });
    const token = await loginAs(user.email);

    const event = await testPrisma.event.create({
      data: {
        eventCode: 'PAY-FAIL-1',
        name: 'Failed Payment Recovery',
        venue: 'Dome',
        category: 'SPORTS',
        dateTime: new Date(Date.now() + 86400000),
        ticketPrice: 900,
        availableSeats: 4,
        totalSeats: 4,
      },
    });

    const holdRes = await request(app)
      .post(`/api/events/${event.id}/holds`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seatLabels: ['D1'] });

    const orderRes = await request(app)
      .post('/api/payments/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ holdId: holdRes.body.hold.id });
    expect(orderRes.status).toBe(201);

    const failBody = JSON.stringify({
      eventId: 'evt_wh_fail_1',
      eventType: 'payment.failed',
      providerOrderId: orderRes.body.payment.providerOrderId,
      reason: 'Bank declined transaction',
    });

    const badWh = await request(app)
      .post('/api/payments/webhooks')
      .set('Content-Type', 'application/json')
      .set('x-eventora-signature', 'invalid-sig')
      .send(failBody);
    expect(badWh.status).toBe(401);

    const okWh = await request(app)
      .post('/api/payments/webhooks')
      .set('Content-Type', 'application/json')
      .set('x-eventora-signature', signHmac(failBody, secret))
      .send(failBody);
    expect(okWh.status).toBe(200);

    const updatedEvent = await testPrisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.availableSeats).toBe(4);

    const seat = await testPrisma.seat.findUnique({
      where: { eventId_label: { eventId: event.id, label: 'D1' } },
    });
    expect(seat?.status).toBe('AVAILABLE');
  });
});
