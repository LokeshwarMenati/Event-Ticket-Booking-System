import { prisma } from '../config/prisma';
import { BadRequestError, NotFoundError } from '../errors/AppError';

export const subscriptionService = {
  async subscribe(userId: string, eventId: string) {
    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) {
      throw new NotFoundError('Event not found.', 'EVENT_NOT_FOUND');
    }
    if (event.dateTime <= new Date()) {
      throw new BadRequestError(
        'EVENT_ALREADY_STARTED',
        'Cannot subscribe to an event that has already started.'
      );
    }
    if (event.availableSeats > 0) {
      throw new BadRequestError(
        'SEATS_ALREADY_AVAILABLE',
        'Tickets are currently available for this event.'
      );
    }

    return prisma.eventSubscription.upsert({
      where: { userId_eventId: { userId, eventId } },
      update: { active: true },
      create: { userId, eventId, active: true },
    });
  },

  async unsubscribe(userId: string, eventId: string) {
    await prisma.eventSubscription.updateMany({
      where: { userId, eventId },
      data: { active: false },
    });
  },

  async listMySubscriptions(userId: string) {
    return prisma.eventSubscription.findMany({
      where: { userId, active: true },
      include: { event: true },
      orderBy: { createdAt: 'desc' },
    });
  },
};
