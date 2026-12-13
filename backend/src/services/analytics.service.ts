import { analyticsRepository } from '../repositories/analytics.repository';

export const analyticsService = {
  async getDashboardStats() {
    const raw = await analyticsRepository.fetchAdminMetrics(new Date());

    const categoryMap = new Map<
      string,
      {
        category: string;
        events: number;
        ticketsSold: number;
        revenue: number;
        capacity: number;
        bookedSeats: number;
      }
    >();

    for (const ev of raw.eventsWithBookings) {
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

    return {
      totalEvents: raw.totalEvents,
      upcomingEvents: raw.upcomingEvents,
      confirmedBookings: raw.confirmedBookings,
      cancelledBookings: raw.cancelledBookings,
      ticketsSold: raw.revenueAgg._sum.tickets ?? 0,
      totalRevenue: Number(raw.revenueAgg._sum.totalPrice ?? 0),
      activeOffers: raw.activeOffers,
      categoryBreakdown: Array.from(categoryMap.values()).sort(
        (a, b) => b.events - a.events
      ),
      recentBookings: raw.recentBookings.map((b) => ({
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
    };
  },
};
