import { prisma } from '../config/prisma';

export const ticketService = {
  async getMyTickets(userId: string) {
    return prisma.ticket.findMany({
      where: { userId },
      include: {
        event: {
          select: {
            id: true,
            name: true,
            eventCode: true,
            venue: true,
            dateTime: true,
            category: true,
            imageUrl: true,
          },
        },
        booking: {
          select: {
            id: true,
            bookingReference: true,
            status: true,
            totalPrice: true,
          },
        },
      },
      orderBy: { issuedAt: 'desc' },
    });
  },
};
