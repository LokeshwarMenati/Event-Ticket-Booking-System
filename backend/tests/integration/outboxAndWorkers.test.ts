import '../helpers/db';
import request from 'supertest';
import { OutboxStatus } from '@prisma/client';
import app from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { createTestUser, resetDatabase, testPrisma } from '../helpers/db';
import { outboxService } from '../../src/services/outbox.service';

jest.setTimeout(35000);

async function loginAs(email: string, password = 'Password123!') {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.token as string;
}

describe('Phase 6: Transactional Outbox, Retry Backoff, DLQ & Workers', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await Promise.all([testPrisma.$disconnect(), prisma.$disconnect()]);
  });

  it('persists transactional OutboxEvent on booking & offer creation and processes it to PROCESSED', async () => {
    const [{ user: admin }, { user: buyer }] = await Promise.all([
      createTestUser({ role: 'ADMIN', email: 'outbox-admin@test.com' }),
      createTestUser({ email: 'outbox-buyer@test.com' }),
    ]);
    const [adminToken, buyerToken] = await Promise.all([
      loginAs(admin.email),
      loginAs(buyer.email),
    ]);

    const event = await testPrisma.event.create({
      data: {
        eventCode: 'OBX-1',
        name: 'Outbox Live Night',
        venue: 'Arena',
        category: 'CONCERT',
        dateTime: new Date(Date.now() + 86400000),
        ticketPrice: 700,
        availableSeats: 20,
        totalSeats: 20,
      },
    });

    const offerRes = await request(app)
      .post('/api/admin/offers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'OUTBOX15',
        title: '15% Launch Discount',
        discountPercent: 15,
        eventId: event.id,
        startsAt: new Date(Date.now() - 3600000).toISOString(),
        endsAt: new Date(Date.now() + 86400000).toISOString(),
        isActive: true,
      });
    expect(offerRes.status).toBe(201);

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ tickets: 1 });
    expect(bookRes.status).toBe(201);

    const pendingOutbox = await testPrisma.outboxEvent.findMany({
      where: { status: OutboxStatus.PENDING },
    });
    expect(pendingOutbox.length).toBeGreaterThanOrEqual(2);
    expect(pendingOutbox.some((e) => e.eventType === 'OFFER_PROMOTION_CREATED')).toBe(true);
    expect(pendingOutbox.some((e) => e.eventType === 'BOOKING_TICKET_DISPATCH')).toBe(true);

    const processed = await outboxService.processPending();
    expect(processed.processedCount).toBeGreaterThanOrEqual(2);

    const remainingPending = await testPrisma.outboxEvent.count({
      where: { status: OutboxStatus.PENDING },
    });
    expect(remainingPending).toBe(0);
  });

  it('retries failed outbox events with exponential backoff and moves exhausted events to DEAD_LETTER', async () => {
    const row = await testPrisma.outboxEvent.create({
      data: {
        aggregateType: 'Test',
        aggregateId: 'bad-id',
        eventType: 'UNKNOWN_FAILURE_EVENT',
        payload: { fail: true },
        status: OutboxStatus.PENDING,
        attempts: 0,
        maxAttempts: 2,
      },
    });

    // Attempt 1 -> FAILED with future nextAttemptAt
    await outboxService.processPending();
    const afterFirst = await testPrisma.outboxEvent.findUnique({ where: { id: row.id } });
    expect(afterFirst?.status).toBe(OutboxStatus.FAILED);
    expect(afterFirst?.attempts).toBe(1);
    expect(afterFirst?.nextAttemptAt.getTime()).toBeGreaterThan(Date.now() - 1000);

    // Force nextAttemptAt due now for attempt 2 -> exhausted -> DEAD_LETTER
    await testPrisma.outboxEvent.update({
      where: { id: row.id },
      data: { nextAttemptAt: new Date(Date.now() - 1000) },
    });

    await outboxService.processPending();
    const afterSecond = await testPrisma.outboxEvent.findUnique({ where: { id: row.id } });
    expect(afterSecond?.status).toBe(OutboxStatus.DEAD_LETTER);
    expect(afterSecond?.attempts).toBe(2);
  });
});
