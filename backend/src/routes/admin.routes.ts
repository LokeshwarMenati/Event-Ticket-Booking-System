import { Router, Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();
router.use(authenticate, authorize(Role.ADMIN));

router.get('/stats', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const now = new Date();
    const [
      totalEvents,
      upcomingEvents,
      confirmedBookings,
      cancelledBookings,
      revenueAgg,
      activeOffers,
      eventsWithBookings,
      recentBookings,
    ] = await Promise.all([
      prisma.event.count(),
      prisma.event.count({ where: { dateTime: { gt: now } } }),
      prisma.booking.count({ where: { status: 'CONFIRMED' } }),
      prisma.booking.count({ where: { status: 'CANCELLED' } }),
      prisma.booking.aggregate({
        where: { status: 'CONFIRMED' },
        _sum: { totalPrice: true, tickets: true },
      }),
      prisma.offer.count({
        where: { isActive: true, startsAt: { lte: now }, endsAt: { gte: now } },
      }),
      prisma.event.findMany({
        select: {
          category: true,
          availableSeats: true,
          totalSeats: true,
          bookings: {
            where: { status: 'CONFIRMED' },
            select: { tickets: true, totalPrice: true },
          },
        },
      }),
      prisma.booking.findMany({
        take: 6,
        orderBy: { bookedAt: 'desc' },
        include: {
          user: { select: { name: true, email: true } },
          event: { select: { name: true, eventCode: true } },
        },
      }),
    ]);

    const categoryMap = new Map<
      string,
      { category: string; events: number; ticketsSold: number; revenue: number; capacity: number; bookedSeats: number }
    >();

    for (const ev of eventsWithBookings) {
      const existing = categoryMap.get(ev.category) ?? {
        category: ev.category,
        events: 0,
        ticketsSold: 0,
        revenue: 0,
        capacity: 0,
        bookedSeats: 0,
      };
      existing.events += 1;
      existing.capacity += ev.totalSeats;
      existing.bookedSeats += Math.max(0, ev.totalSeats - ev.availableSeats);
      for (const b of ev.bookings) {
        existing.ticketsSold += b.tickets;
        existing.revenue += Number(b.totalPrice);
      }
      categoryMap.set(ev.category, existing);
    }

    res.status(200).json({
      stats: {
        totalEvents,
        upcomingEvents,
        confirmedBookings,
        cancelledBookings,
        ticketsSold: revenueAgg._sum.tickets ?? 0,
        totalRevenue: Number(revenueAgg._sum.totalPrice ?? 0),
        activeOffers,
        categoryBreakdown: Array.from(categoryMap.values()).sort(
          (a, b) => b.events - a.events
        ),
        recentBookings: recentBookings.map((b) => ({
          id: b.id,
          bookingReference: b.bookingReference,
          userName: b.user.name,
          eventName: b.event.name,
          eventCode: b.event.eventCode,
          tickets: b.tickets,
          totalPrice: Number(b.totalPrice),
          status: b.status,
          bookedAt: b.bookedAt,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
