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
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

const pastDate = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

describe('Events CRUD & Search API', () => {
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    await resetDatabase();
    const admin = await createTestUser({
      email: 'admin@events.test',
      password: 'Password123!',
      role: Role.ADMIN,
    });
    const user = await createTestUser({
      email: 'user@events.test',
      password: 'Password123!',
      role: Role.USER,
    });
    adminToken = await getToken(admin.user.email, 'Password123!');
    userToken = await getToken(user.user.email, 'Password123!');
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  describe('POST /api/events', () => {
    it('allows ADMIN to create an event and normalizes category', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'CON-001',
          name: 'Neon Pulse Concert',
          description: 'Live synthwave night',
          venue: 'Indigo Arena, Pune',
          category: 'concert',
          dateTime: futureDate(7),
          ticketPrice: 1200,
          availableSeats: 100,
        });

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        eventCode: 'CON-001',
        name: 'Neon Pulse Concert',
        venue: 'Indigo Arena, Pune',
        category: 'CONCERT',
        availableSeats: 100,
      });
      expect(Number(res.body.event.ticketPrice)).toBe(1200);
    });

    it('rejects duplicate eventCode with 409', async () => {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'DUP-101',
          name: 'First Event',
          venue: 'Hall A',
          category: 'CONFERENCE',
          dateTime: futureDate(5),
          ticketPrice: 500,
          availableSeats: 50,
        });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'DUP-101',
          name: 'Second Event',
          venue: 'Hall B',
          category: 'SPORTS',
          dateTime: futureDate(6),
          ticketPrice: 600,
          availableSeats: 40,
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EVENT_CODE_EXISTS');
    });

    it('rejects non-admin USER with 403', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'USR-001',
          name: 'Unauthorized Event',
          venue: 'Hall',
          category: 'CONCERT',
          dateTime: futureDate(5),
          ticketPrice: 500,
          availableSeats: 50,
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('GET /api/events', () => {
    it('rejects unauthenticated access with 401', async () => {
      const res = await request(app).get('/api/events');
      expect(res.status).toBe(401);
    });

    it('returns only upcoming events ordered by dateTime', async () => {
      await testPrisma.event.createMany({
        data: [
          {
            eventCode: 'PAST-1',
            name: 'Past Show',
            venue: 'Old Hall',
            category: 'THEATRE',
            dateTime: new Date(pastDate(2)),
            ticketPrice: 300,
            availableSeats: 20,
            totalSeats: 20,
          },
          {
            eventCode: 'FUT-2',
            name: 'Later Show',
            venue: 'Hall B',
            category: 'CONCERT',
            dateTime: new Date(futureDate(10)),
            ticketPrice: 900,
            availableSeats: 30,
            totalSeats: 30,
          },
          {
            eventCode: 'FUT-1',
            name: 'Sooner Show',
            venue: 'Hall A',
            category: 'CONFERENCE',
            dateTime: new Date(futureDate(3)),
            ticketPrice: 400,
            availableSeats: 50,
            totalSeats: 50,
          },
        ],
      });

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events[0].eventCode).toBe('FUT-1');
      expect(res.body.events[1].eventCode).toBe('FUT-2');
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await testPrisma.event.createMany({
        data: [
          {
            eventCode: 'SRC-1',
            name: 'Jazz Night Live',
            venue: 'Blue Note Bengaluru',
            category: 'CONCERT',
            dateTime: new Date(futureDate(5)),
            ticketPrice: 1000,
            availableSeats: 40,
            totalSeats: 40,
          },
          {
            eventCode: 'SRC-2',
            name: 'AI Builders Summit',
            venue: 'Hyderabad Convention',
            category: 'CONFERENCE',
            dateTime: new Date(futureDate(15)),
            ticketPrice: 2500,
            availableSeats: 100,
            totalSeats: 100,
          },
          {
            eventCode: 'SRC-3',
            name: 'City Marathon',
            venue: 'Bengaluru Cubbon Park',
            category: 'SPORTS',
            dateTime: new Date(futureDate(25)),
            ticketPrice: 500,
            availableSeats: 200,
            totalSeats: 200,
          },
        ],
      });
    });

    it('filters by name, venue, category, date range, and price range', async () => {
      const byName = await request(app)
        .get('/api/events/search?name=jazz')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events).toHaveLength(1);
      expect(byName.body.events[0].eventCode).toBe('SRC-1');

      const byVenueAndPrice = await request(app)
        .get('/api/events/search?venue=bengaluru&minPrice=400&maxPrice=800')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenueAndPrice.status).toBe(200);
      expect(byVenueAndPrice.body.events).toHaveLength(1);
      expect(byVenueAndPrice.body.events[0].eventCode).toBe('SRC-3');

      const byCategoryAndDates = await request(app)
        .get(
          `/api/events/search?category=CONFERENCE&startDate=${encodeURIComponent(futureDate(10))}&endDate=${encodeURIComponent(futureDate(20))}`
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategoryAndDates.status).toBe(200);
      expect(byCategoryAndDates.body.events).toHaveLength(1);
      expect(byCategoryAndDates.body.events[0].eventCode).toBe('SRC-2');
    });

    it('rejects invalid price range with 400', async () => {
      const res = await request(app)
        .get('/api/events/search?minPrice=2000&maxPrice=500')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PRICE_RANGE');
    });

    it('supports availableOnly filter and sortBy price_asc / price_desc', async () => {
      await testPrisma.event.create({
        data: {
          eventCode: 'SRC-ZERO',
          name: 'Sold Out Show',
          venue: 'Delhi Hall',
          category: 'CONCERT',
          dateTime: new Date(futureDate(3)),
          ticketPrice: 100,
          availableSeats: 0,
          totalSeats: 10,
        },
      });

      const availSorted = await request(app)
        .get('/api/events/search?availableOnly=true&sortBy=price_asc')
        .set('Authorization', `Bearer ${userToken}`);

      expect(availSorted.status).toBe(200);
      expect(availSorted.body.events).toHaveLength(3);
      expect(availSorted.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'SRC-3',
        'SRC-1',
        'SRC-2',
      ]);
    });

    it('accepts YYYY-MM-DD date-only strings in startDate and endDate search', async () => {
      const start = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
      const end = new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10);

      const res = await request(app)
        .get(`/api/events/search?startDate=${start}&endDate=${end}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].eventCode).toBe('SRC-2');
    });
  });

  describe('PUT /api/events/:id & DELETE /api/events/:id', () => {
    it('allows ADMIN to update and delete an event, and rejects duplicate eventCode on update', async () => {
      const created1 = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UPD-1',
          name: 'Original Name',
          venue: 'Venue 1',
          category: 'THEATRE',
          dateTime: futureDate(8),
          ticketPrice: 700,
          availableSeats: 30,
        });

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UPD-2',
          name: 'Other Event',
          venue: 'Venue 2',
          category: 'SPORTS',
          dateTime: futureDate(9),
          ticketPrice: 800,
          availableSeats: 30,
        });

      const id1 = created1.body.event.id;

      const conflictRes = await request(app)
        .put(`/api/events/${id1}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'UPD-2' });
      expect(conflictRes.status).toBe(409);
      expect(conflictRes.body.error.code).toBe('EVENT_CODE_EXISTS');

      const updateRes = await request(app)
        .put(`/api/events/${id1}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated Name', ticketPrice: 750 });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.event.name).toBe('Updated Name');
      expect(Number(updateRes.body.event.ticketPrice)).toBe(750);

      const deleteRes = await request(app)
        .delete(`/api/events/${id1}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleteRes.status).toBe(200);

      const getDeleted = await request(app)
        .get(`/api/events/${id1}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(getDeleted.status).toBe(404);
    });
  });
});
