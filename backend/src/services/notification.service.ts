import { prisma } from '../config/prisma';
import { ForbiddenError, NotFoundError } from '../errors/AppError';

export const notificationService = {
  async list(userId: string) {
    return prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  },

  async unreadCount(userId: string): Promise<number> {
    return prisma.notification.count({
      where: { userId, isRead: false },
    });
  },

  async markAsRead(userId: string, notificationId: string) {
    const existing = await prisma.notification.findUnique({
      where: { id: notificationId },
    });
    if (!existing) {
      throw new NotFoundError('Notification not found.', 'NOTIFICATION_NOT_FOUND');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenError('You can only update your own notifications.');
    }

    return prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });
  },

  async markAllAsRead(userId: string) {
    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  },
};
