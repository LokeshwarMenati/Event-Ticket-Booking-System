import { Event, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

export const eventRepository = {
  findById(id: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { id } });
  },

  findByIdWithMeta(id: string, userId: string) {
    const now = new Date();
    return prisma.event.findUnique({
      where: { id },
      include: {
        offers: {
          where: {
            isActive: true,
            startsAt: { lte: now },
            endsAt: { gte: now },
          },
          orderBy: { discountPercent: 'desc' },
        },
        wishlists: {
          where: { userId },
          select: { id: true },
        },
        subscriptions: {
          where: { userId, active: true },
          select: { id: true },
        },
      },
    });
  },

  findByEventCode(eventCode: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { eventCode } });
  },

  findUpcoming(now: Date): Promise<Event[]> {
    return prisma.event.findMany({
      where: { dateTime: { gt: now } },
      orderBy: { dateTime: 'asc' },
    });
  },

  findAllForAdmin(): Promise<Event[]> {
    return prisma.event.findMany({
      orderBy: { dateTime: 'asc' },
    });
  },

  search(
    where: Prisma.EventWhereInput,
    orderBy: Prisma.EventOrderByWithRelationInput = { dateTime: 'asc' }
  ): Promise<Event[]> {
    return prisma.event.findMany({
      where,
      orderBy,
    });
  },

  create(data: Prisma.EventCreateInput): Promise<Event> {
    return prisma.event.create({ data });
  },

  update(id: string, data: Prisma.EventUpdateInput): Promise<Event> {
    return prisma.event.update({ where: { id }, data });
  },

  countBookings(id: string): Promise<number> {
    return prisma.booking.count({ where: { eventId: id } });
  },

  delete(id: string): Promise<Event> {
    return prisma.event.delete({ where: { id } });
  },
};
