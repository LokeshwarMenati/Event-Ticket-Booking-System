import '../helpers/db';
import request from 'supertest';
import app from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { createTestUser, resetDatabase, testPrisma } from '../helpers/db';

jest.setTimeout(40000);

async function loginAs(email: string, password = 'Password123!') {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.token as string;
}

describe('Phase 4: Seat Holds, Normalization, Idempotency & State Transitions', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await Promise.all([testPrisma.$disconnect(), prisma.$disconnect()]);
  });

  it('creates a 5-minute seat hold, rejects concurrent same-seat hold, and exposes heldSeats', async () => {
    const [{ user: admin }, { user: u1 }, { user: u2 }] = await Promise.all([
      createTestUser({ role: 'ADMIN', email: 'admin4@test.com' }),
      createTestUser({ email: 'u1@test.com' }),
      createTestUser({ email: 'u2@test.com' }),
    ]);
    const [adminToken, t1, t2] = await Promise.all([
      loginAs(admin.email),
      loginAs(u1.email),
      loginAs(u2.email),
    ]);

    const venueRes = await request(app)
      .post('/api/venues')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Jawaharlal Nehru Stadium', city: 'New Delhi', totalCapacity: 500 });
    expect(venueRes.status).toBe(201);

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'HOLD-EVT-1',
        name: 'Hold Test Concert',
        venue: 'Jawaharlal Nehru Stadium, New Delhi',
        venueId: venueRes.body.venue.id,
        category: 'CONCERT',
        dateTime: new Date(Date.now() + 86400000).toISOString(),
        ticketPrice: 1200,
        availableSeats: 20,
      });
    expect(eventRes.status).toBe(201);
    const eventId = eventRes.body.event.id as string;

    // Two users race to hold seat A1 simultaneously
    const [r1, r2] = await Promise.all([
      request(app)
        .post(`/api/events/${eventId}/holds`)
        .set('Authorization', `Bearer ${t1}`)
        .send({ seatLabels: ['A1', 'A2'] }),
      request(app)
        .post(`/api/events/${eventId}/holds`)
        .set('Authorization', `Bearer ${t2}`)
        .send({ seatLabels: ['A1'] }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const winner = r1.status === 201 ? r1 : r2;
    const expectedRemaining = r1.status === 201 ? 18 : 19;
    expect(winner.body.hold.status).toBe('ACTIVE');
    expect(new Date(winner.body.hold.expiresAt).getTime()).toBeGreaterThan(
      Date.now() + 4 * 60 * 1000
    );

    const eventDetails = await request(app)
      .get(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${t1}`);
    expect(eventDetails.status).toBe(200);
    expect(eventDetails.body.event.availableSeats).toBe(expectedRemaining);
    expect(eventDetails.body.event.heldSeats).toEqual(
      expect.arrayContaining(r1.status === 201 ? ['A1', 'A2'] : ['A1'])
    );
  });

  it('automatically expires lapsed holds, restores inventory, and allows re-booking that seat', async () => {
    const [{ user: u1 }, { user: u2 }] = await Promise.all([
      createTestUser({ email: 'exp1@test.com' }),
      createTestUser({ email: 'exp2@test.com' }),
    ]);
    const [t1, t2] = await Promise.all([loginAs(u1.email), loginAs(u2.email)]);

    const event = await testPrisma.event.create({
      data: {
        eventCode: 'EXP-1',
        name: 'Expiry Showcase',
        venue: 'Arena',
        category: 'THEATRE',
        dateTime: new Date(Date.now() + 86400000),
        ticketPrice: 500,
        availableSeats: 5,
        totalSeats: 5,
      },
    });

    const holdRes = await request(app)
      .post(`/api/events/${event.id}/holds`)
      .set('Authorization', `Bearer ${t1}`)
      .send({ seatLabels: ['B1', 'B2'] });
    expect(holdRes.status).toBe(201);

    // Backdate expiresAt in DB to simulate elapsed 5-minute TTL
    await testPrisma.seatHold.update({
      where: { id: holdRes.body.hold.id },
      data: { expiresAt: new Date(Date.now() - 10000) },
    });

    // Confirming an expired hold must fail cleanly and restore inventory
    const confirmExpired = await request(app)
      .post(`/api/holds/${holdRes.body.hold.id}/confirm`)
      .set('Authorization', `Bearer ${t1}`)
      .send({});
    expect(confirmExpired.status).toBe(409);
    expect(confirmExpired.body.error.code).toBe('HOLD_EXPIRED');

    // Inventory should now be fully restored to 5 and User 2 can claim B1
    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${t2}`)
      .send({ tickets: 1, seatNumbers: ['B1'] });
    expect(bookRes.status).toBe(201);

    const updatedEvent = await testPrisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.availableSeats).toBe(4);
  });

  it('confirms a hold into normalized Tickets and enforces Idempotency-Key deduplication', async () => {
    const { user: u1 } = await createTestUser({ email: 'idem@test.com' });
    const token = await loginAs(u1.email);

    const event = await testPrisma.event.create({
      data: {
        eventCode: 'IDEM-1',
        name: 'Idempotent Gala',
        venue: 'Auditorium',
        category: 'CONFERENCE',
        dateTime: new Date(Date.now() + 86400000),
        ticketPrice: 1000,
        availableSeats: 10,
        totalSeats: 10,
      },
    });

    const holdRes = await request(app)
      .post(`/api/events/${event.id}/holds`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seatLabels: ['C1', 'C2'] });
    expect(holdRes.status).toBe(201);

    const idemKey = 'idem-confirm-key-001';
    const c1 = await request(app)
      .post(`/api/holds/${holdRes.body.hold.id}/confirm`)
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', idemKey)
      .send({ attendeeName: 'Idem User', attendeeEmail: u1.email });
    expect(c1.status).toBe(201);

    // Same key + same payload replays the original response without double-booking
    const c2 = await request(app)
      .post(`/api/holds/${holdRes.body.hold.id}/confirm`)
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', idemKey)
      .send({ attendeeName: 'Idem User', attendeeEmail: u1.email });
    expect(c2.status).toBe(201);
    expect(c2.body.booking.id).toBe(c1.body.booking.id);

    // Same key + different payload -> 409 mismatch
    const c3 = await request(app)
      .post(`/api/holds/${holdRes.body.hold.id}/confirm`)
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', idemKey)
      .send({ attendeeName: 'Other User', attendeeEmail: u1.email });
    expect(c3.status).toBe(409);
    expect(c3.body.error.code).toBe('IDEMPOTENCY_KEY_REUSE_MISMATCH');

    // Normalized Ticket rows should exist for both C1 and C2
    const ticketsRes = await request(app)
      .get('/api/tickets/me')
      .set('Authorization', `Bearer ${token}`);
    expect(ticketsRes.status).toBe(200);
    expect(ticketsRes.body.tickets).toHaveLength(2);
    expect(ticketsRes.body.tickets.map((t: { seatLabel: string }) => t.seatLabel).sort()).toEqual([
      'C1',
      'C2',
    ]);

    // Cancelling booking releases seats & voids Tickets
    const cancelRes = await request(app)
      .post(`/api/bookings/${c1.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);
    expect(cancelRes.status).toBe(200);

    const seats = await testPrisma.seat.findMany({
      where: { eventId: event.id, label: { in: ['C1', 'C2'] } },
    });
    expect(seats.every((s) => s.status === 'AVAILABLE')).toBe(true);
  });
});
