import '../helpers/db';
import request from 'supertest';
import { Role } from '@prisma/client';
import app from '../../src/app';
import { createTestUser, resetDatabase, testPrisma } from '../helpers/db';

async function getToken(email: string, password: string): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.token;
}

const futureDate = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000);

const pastDate = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000);

describe('Bookings, Seat Management, Cancellation & Concurrency API', () => {
  let adminToken: string;
  let userAToken: string;
  let userBToken: string;

  beforeEach(async () => {
    await resetDatabase();
    const admin = await createTestUser({
      email: 'admin@book.test',
      password: 'Password123!',
      role: Role.ADMIN,
    });
    const userA = await createTestUser({
      email: 'usera@book.test',
      password: 'Password123!',
      role: Role.USER,
    });
    const userB = await createTestUser({
      email: 'userb@book.test',
      password: 'Password123!',
      role: Role.USER,
    });

    adminToken = await getToken(admin.user.email, 'Password123!');
    userAToken = await getToken(userA.user.email, 'Password123!');
    userBToken = await getToken(userB.user.email, 'Password123!');
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, decrements seats, generates bookingReference, and preserves price snapshot', async () => {
      const ev = await testPrisma.event.create({
        data: {
          eventCode: 'BK-001',
          name: 'Symphony Night',
          venue: 'Main Hall',
          category: 'CONCERT',
          dateTime: futureDate(10),
          ticketPrice: 1000,
          availableSeats: 10,
          totalSeats: 10,
        },
      });

      const res = await request(app)
        .post(`/api/events/${ev.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.booking.tickets).toBe(3);
      expect(Number(res.body.booking.totalPrice)).toBe(3000);
      expect(res.body.booking.status).toBe('CONFIRMED');
      expect(res.body.booking.bookingReference).toMatch(/^EVT-/);

      const updatedEv = await testPrisma.event.findUnique({ where: { id: ev.id } });
      expect(updatedEv!.availableSeats).toBe(7);

      // Admin raises price later; existing booking totalPrice must stay 3000.
      await request(app)
        .put(`/api/events/${ev.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 1500 });

      const myBookings = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userAToken}`);
      expect(myBookings.status).toBe(200);
      expect(Number(myBookings.body.bookings[0].totalPrice)).toBe(3000);
    });

    it('rejects invalid ticket counts (0, -1, 1.5) without changing seats', async () => {
      const ev = await testPrisma.event.create({
        data: {
          eventCode: 'BK-002',
          name: 'Validation Show',
          venue: 'Hall',
          category: 'THEATRE',
          dateTime: futureDate(5),
          ticketPrice: 500,
          availableSeats: 10,
          totalSeats: 10,
        },
      });

      for (const invalid of [0, -1, 1.5]) {
        const res = await request(app)
          .post(`/api/events/${ev.id}/book`)
          .set('Authorization', `Bearer ${userAToken}`)
          .send({ tickets: invalid });
        expect(res.status).toBe(400);
      }

      const unchanged = await testPrisma.event.findUnique({ where: { id: ev.id } });
      expect(unchanged!.availableSeats).toBe(10);
    });

    it('rejects booking exceeding availableSeats with 409', async () => {
      const ev = await testPrisma.event.create({
        data: {
          eventCode: 'BK-003',
          name: 'Limited Show',
          venue: 'Hall',
          category: 'SPORTS',
          dateTime: futureDate(5),
          ticketPrice: 500,
          availableSeats: 2,
          totalSeats: 2,
        },
      });

      const res = await request(app)
        .post(`/api/events/${ev.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('INSUFFICIENT_SEATS');

      const unchanged = await testPrisma.event.findUnique({ where: { id: ev.id } });
      expect(unchanged!.availableSeats).toBe(2);
    });

    it('rejects booking for past events with 400', async () => {
      const ev = await testPrisma.event.create({
        data: {
          eventCode: 'BK-PAST',
          name: 'Past Event',
          venue: 'Old Hall',
          category: 'CONFERENCE',
          dateTime: pastDate(1),
          ticketPrice: 500,
          availableSeats: 10,
          totalSeats: 10,
        },
      });

      const res = await request(app)
        .post(`/api/events/${ev.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('EVENT_ALREADY_STARTED');
    });

    it('prevents overbooking during simultaneous concurrent requests', async () => {
      const ev = await testPrisma.event.create({
        data: {
          eventCode: 'BK-RACE',
          name: 'High Demand Drop',
          venue: 'Arena',
          category: 'CONCERT',
          dateTime: futureDate(10),
          ticketPrice: 1000,
          availableSeats: 3,
          totalSeats: 3,
        },
      });

      const requests = Array.from({ length: 6 }, () =>
        request(app)
          .post(`/api/events/${ev.id}/book`)
          .set('Authorization', `Bearer ${userAToken}`)
          .send({ tickets: 1 })
      );

      const results = await Promise.all(requests);
      const successes = results.filter((r) => r.status === 201);
      const conflicts = results.filter((r) => r.status === 409);

      expect(successes).toHaveLength(3);
      expect(conflicts).toHaveLength(3);

      const finalEv = await testPrisma.event.findUnique({ where: { id: ev.id } });
      expect(finalEv!.availableSeats).toBe(0);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows ADMIN to add seats and rejects non-admin USER', async () => {
      const ev = await testPrisma.event.create({
        data: {
          eventCode: 'SEAT-1',
          name: 'Seat Expansion Show',
          venue: 'Hall',
          category: 'CONCERT',
          dateTime: futureDate(6),
          ticketPrice: 800,
          availableSeats: 5,
          totalSeats: 5,
        },
      });

      const forbidden = await request(app)
        .post(`/api/events/${ev.id}/add-seats`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ seats: 10 });
      expect(forbidden.status).toBe(403);

      const ok = await request(app)
        .post(`/api/events/${ev.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 15 });
      expect(ok.status).toBe(200);
      expect(ok.body.event.availableSeats).toBe(20);
      expect(ok.body.event.totalSeats).toBe(20);
    });
  });

  describe('GET /api/bookings/me & POST /api/bookings/:id/cancel', () => {
    it('enforces ownership, prevents double cancellation, and restores seats', async () => {
      const ev = await testPrisma.event.create({
        data: {
          eventCode: 'CAN-1',
          name: 'Cancellable Show',
          venue: 'Hall',
          category: 'THEATRE',
          dateTime: futureDate(8),
          ticketPrice: 600,
          availableSeats: 10,
          totalSeats: 10,
        },
      });

      const bookRes = await request(app)
        .post(`/api/events/${ev.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.booking.id;

      // User B sees empty bookings and cannot cancel User A's booking
      const userBList = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userBToken}`);
      expect(userBList.body.bookings).toHaveLength(0);

      const nonOwnerCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userBToken}`);
      expect(nonOwnerCancel.status).toBe(403);

      // Owner cancels -> seats restored from 6 back to 10
      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`);
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe('CANCELLED');

      const restoredEv = await testPrisma.event.findUnique({ where: { id: ev.id } });
      expect(restoredEv!.availableSeats).toBe(10);

      // Double cancellation rejected
      const secondCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`);
      expect(secondCancel.status).toBe(409);
      expect(secondCancel.body.error.code).toBe('ALREADY_CANCELLED');

      const still10 = await testPrisma.event.findUnique({ where: { id: ev.id } });
      expect(still10!.availableSeats).toBe(10);
    });

    it('rejects cancellation after event has started', async () => {
      const ev = await testPrisma.event.create({
        data: {
          eventCode: 'CAN-PAST',
          name: 'Started Show',
          venue: 'Hall',
          category: 'SPORTS',
          dateTime: pastDate(1),
          ticketPrice: 500,
          availableSeats: 10,
          totalSeats: 10,
        },
      });

      const booking = await testPrisma.booking.create({
        data: {
          bookingReference: 'EVT-PAST-001',
          userId: (await testPrisma.user.findUnique({ where: { email: 'usera@book.test' } }))!.id,
          eventId: ev.id,
          tickets: 2,
          unitPriceSnapshot: 500,
          totalPrice: 1000,
          status: 'CONFIRMED',
        },
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('EVENT_ALREADY_STARTED');
    });
  });

  describe('POST /api/bookings/:id/email', () => {
    it('enforces booking ownership and reports SMTP configuration status honestly', async () => {
      const ev = await testPrisma.event.create({
        data: {
          eventCode: 'EML-1',
          name: 'Email Ticket Concert',
          venue: 'Grand Arena',
          category: 'CONCERT',
          dateTime: futureDate(6),
          ticketPrice: 900,
          availableSeats: 15,
          totalSeats: 15,
        },
      });

      const bookRes = await request(app)
        .post(`/api/events/${ev.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 2, attendeeName: 'Aarav', attendeeEmail: 'aarav@example.com' });
      const bookingId = bookRes.body.booking.id;

      const forbidden = await request(app)
        .post(`/api/bookings/${bookingId}/email`)
        .set('Authorization', `Bearer ${userBToken}`);
      expect(forbidden.status).toBe(403);

      const ownerRes = await request(app)
        .post(`/api/bookings/${bookingId}/email`)
        .set('Authorization', `Bearer ${userAToken}`);
      expect(ownerRes.status).toBe(200);
      expect(ownerRes.body.recipient).toBe('aarav@example.com');
      expect(typeof ownerRes.body.sent).toBe('boolean');
      expect(typeof ownerRes.body.configured).toBe('boolean');
    });
  });
});
