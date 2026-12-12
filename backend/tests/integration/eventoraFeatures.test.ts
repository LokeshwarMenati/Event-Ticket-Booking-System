import '../helpers/db';
import request from 'supertest';
import { Role } from '@prisma/client';
import app from '../../src/app';
import { createTestUser, resetDatabase, testPrisma } from '../helpers/db';

async function getToken(email: string, password: string): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.token;
}

const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000);

describe('Eventora Features: Offers, Wishlist, Availability Alerts & Notifications', () => {
  let adminToken: string;
  let userAToken: string;
  let userBToken: string;

  beforeEach(async () => {
    await resetDatabase();
    const admin = await createTestUser({
      email: 'admin@feat.test',
      password: 'Password123!',
      role: Role.ADMIN,
    });
    const userA = await createTestUser({
      email: 'usera@feat.test',
      password: 'Password123!',
      role: Role.USER,
    });
    const userB = await createTestUser({
      email: 'userb@feat.test',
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

  describe('Offers & Promotions', () => {
    it('allows ADMIN to manage offers, and USER to see and apply valid offers during booking', async () => {
      const ev = await testPrisma.event.create({
        data: {
          eventCode: 'OFR-EV1',
          name: 'Festival Mainstage',
          venue: 'Open Grounds',
          category: 'FESTIVAL',
          dateTime: daysFromNow(12),
          ticketPrice: 1000,
          availableSeats: 20,
          totalSeats: 20,
        },
      });

      const forbidden = await request(app)
        .post('/api/admin/offers')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          code: 'EARLY20',
          title: 'Early Bird 20%',
          discountPercent: 20,
          eventId: ev.id,
          startsAt: daysFromNow(-1).toISOString(),
          endsAt: daysFromNow(5).toISOString(),
        });
      expect(forbidden.status).toBe(403);

      const createOffer = await request(app)
        .post('/api/admin/offers')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code: 'EARLY20',
          title: 'Early Bird 20%',
          discountPercent: 20,
          eventId: ev.id,
          startsAt: daysFromNow(-1).toISOString(),
          endsAt: daysFromNow(5).toISOString(),
        });
      expect(createOffer.status).toBe(201);
      const offerId = createOffer.body.offer.id;

      // User sees valid active offer
      const activeOffers = await request(app)
        .get('/api/offers')
        .set('Authorization', `Bearer ${userAToken}`);
      expect(activeOffers.status).toBe(200);
      expect(activeOffers.body.offers).toHaveLength(1);

      // Book 2 tickets with 20% discount -> 2000 * 0.8 = 1600
      const bookRes = await request(app)
        .post(`/api/events/${ev.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 2, offerId });
      expect(bookRes.status).toBe(201);
      expect(bookRes.body.booking.discountPercentSnapshot).toBe(20);
      expect(Number(bookRes.body.booking.totalPrice)).toBe(1600);

      // Admin deactivates offer -> subsequent booking with offerId fails with 400
      const toggleRes = await request(app)
        .patch(`/api/admin/offers/${offerId}/toggle`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(toggleRes.status).toBe(200);
      expect(toggleRes.body.offer.isActive).toBe(false);

      const failBook = await request(app)
        .post(`/api/events/${ev.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 1, offerId });
      expect(failBook.status).toBe(400);
      expect(failBook.body.error.code).toBe('OFFER_NOT_ELIGIBLE');
    });
  });

  describe('Wishlist', () => {
    it('adds, lists, and removes saved events per user', async () => {
      const ev = await testPrisma.event.create({
        data: {
          eventCode: 'WSH-1',
          name: 'Indie Acoustic Night',
          venue: 'Rooftop Club',
          category: 'CONCERT',
          dateTime: daysFromNow(9),
          ticketPrice: 750,
          availableSeats: 30,
          totalSeats: 30,
        },
      });

      const addRes = await request(app)
        .post(`/api/wishlist/${ev.id}`)
        .set('Authorization', `Bearer ${userAToken}`);
      expect(addRes.status).toBe(201);

      const listA = await request(app)
        .get('/api/wishlist')
        .set('Authorization', `Bearer ${userAToken}`);
      expect(listA.status).toBe(200);
      expect(listA.body.wishlist).toHaveLength(1);
      expect(listA.body.wishlist[0].event.id).toBe(ev.id);

      const listB = await request(app)
        .get('/api/wishlist')
        .set('Authorization', `Bearer ${userBToken}`);
      expect(listB.body.wishlist).toHaveLength(0);

      const delRes = await request(app)
        .delete(`/api/wishlist/${ev.id}`)
        .set('Authorization', `Bearer ${userAToken}`);
      expect(delRes.status).toBe(200);

      const listAfter = await request(app)
        .get('/api/wishlist')
        .set('Authorization', `Bearer ${userAToken}`);
      expect(listAfter.body.wishlist).toHaveLength(0);
    });
  });

  describe('Ticket Availability Alerts & Notification Center', () => {
    it('subscribes on sold-out event, notifies once on restock without reserving, and supports read/unread', async () => {
      const ev = await testPrisma.event.create({
        data: {
          eventCode: 'ALT-1',
          name: 'Sold Out Tech Gala',
          venue: 'Grand Hall',
          category: 'CONFERENCE',
          dateTime: daysFromNow(14),
          ticketPrice: 1200,
          availableSeats: 1,
          totalSeats: 1,
        },
      });

      // Cannot subscribe while seats are still available
      const earlySub = await request(app)
        .post(`/api/events/${ev.id}/subscribe`)
        .set('Authorization', `Bearer ${userBToken}`);
      expect(earlySub.status).toBe(400);

      // User A books last seat -> event is now sold out
      const bookRes = await request(app)
        .post(`/api/events/${ev.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 1 });
      expect(bookRes.status).toBe(201);

      // User B subscribes to "Notify Me"
      const subRes = await request(app)
        .post(`/api/events/${ev.id}/subscribe`)
        .set('Authorization', `Bearer ${userBToken}`);
      expect(subRes.status).toBe(201);

      // User A cancels -> User B receives TICKET_AVAILABLE notification
      await request(app)
        .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`);

      // Admin also adds seats right after -> User B should NOT receive duplicate for same cycle
      await request(app)
        .post(`/api/events/${ev.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 5 });

      const notifRes = await request(app)
        .get('/api/notifications')
        .set('Authorization', `Bearer ${userBToken}`);
      expect(notifRes.status).toBe(200);
      const availNotifs = notifRes.body.notifications.filter(
        (n: { type: string }) => n.type === 'TICKET_AVAILABLE'
      );
      expect(availNotifs).toHaveLength(1);
      expect(availNotifs[0].linkUrl).toBe(`/events/${ev.id}`);
      expect(availNotifs[0].message.toLowerCase()).toContain('not reserved');

      const unreadRes = await request(app)
        .get('/api/notifications/unread-count')
        .set('Authorization', `Bearer ${userBToken}`);
      expect(unreadRes.body.unreadCount).toBe(1);

      // Mark as read
      const markRead = await request(app)
        .patch(`/api/notifications/${availNotifs[0].id}/read`)
        .set('Authorization', `Bearer ${userBToken}`);
      expect(markRead.status).toBe(200);
      expect(markRead.body.notification.isRead).toBe(true);

      const unreadAfter = await request(app)
        .get('/api/notifications/unread-count')
        .set('Authorization', `Bearer ${userBToken}`);
      expect(unreadAfter.body.unreadCount).toBe(0);
    });
  });
});
