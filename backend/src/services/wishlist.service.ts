import { prisma } from '../config/prisma';
import { NotFoundError } from '../errors/AppError';

export const wishlistService = {
  async list(userId: string) {
    return prisma.wishlist.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { createdAt: 'desc' },
    });
  },

  async add(userId: string, eventId: string) {
    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) {
      throw new NotFoundError('Event not found.', 'EVENT_NOT_FOUND');
    }

    return prisma.wishlist.upsert({
      where: { userId_eventId: { userId, eventId } },
      update: {},
      create: { userId, eventId },
      include: { event: true },
    });
  },

  async remove(userId: string, eventId: string) {
    await prisma.wishlist.deleteMany({
      where: { userId, eventId },
    });
  },
};
