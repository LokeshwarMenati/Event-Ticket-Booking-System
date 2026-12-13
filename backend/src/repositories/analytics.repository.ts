import { prisma } from '../config/prisma';

export const analyticsRepository = {
  async fetchAdminMetrics(now: Date) {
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

    return {
      totalEvents,
      upcomingEvents,
      confirmedBookings,
      cancelledBookings,
      revenueAgg,
      activeOffers,
      eventsWithBookings,
      recentBookings,
    };
  },
};
