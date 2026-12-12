import { prisma } from '../config/prisma';
import { BadRequestError, ConflictError, NotFoundError } from '../errors/AppError';
import { CreateOfferInput, UpdateOfferInput } from '../validators/offer.validator';

export const offerService = {
  async listActiveOffers() {
    const now = new Date();
    return prisma.offer.findMany({
      where: {
        isActive: true,
        startsAt: { lte: now },
        endsAt: { gte: now },
      },
      include: {
        event: {
          select: { id: true, name: true, eventCode: true, dateTime: true },
        },
      },
      orderBy: { discountPercent: 'desc' },
    });
  },

  async listAllOffersAdmin() {
    return prisma.offer.findMany({
      include: {
        event: {
          select: { id: true, name: true, eventCode: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async createOffer(input: CreateOfferInput) {
    const startsAt = new Date(input.startsAt);
    const endsAt = new Date(input.endsAt);
    if (startsAt >= endsAt) {
      throw new BadRequestError('INVALID_DATE_RANGE', 'endsAt must be after startsAt.');
    }

    const existing = await prisma.offer.findUnique({ where: { code: input.code } });
    if (existing) {
      throw new ConflictError('OFFER_CODE_EXISTS', `Offer code "${input.code}" already exists.`);
    }

    if (input.eventId) {
      const ev = await prisma.event.findUnique({ where: { id: input.eventId } });
      if (!ev) {
        throw new NotFoundError('Associated event not found.', 'EVENT_NOT_FOUND');
      }
    }

    const offer = await prisma.offer.create({
      data: {
        code: input.code,
        title: input.title,
        description: input.description ?? null,
        discountPercent: input.discountPercent,
        eventId: input.eventId ?? null,
        startsAt,
        endsAt,
        isActive: input.isActive ?? true,
      },
      include: {
        event: { select: { id: true, name: true, eventCode: true } },
      },
    });

    if (offer.isActive) {
      const users = await prisma.user.findMany({
        where: { role: 'USER' },
        select: { id: true },
      });
      if (users.length > 0) {
        await prisma.notification.createMany({
          data: users.map((u) => ({
            userId: u.id,
            type: 'OFFER_PROMOTION',
            title: `New Offer: ${offer.discountPercent}% Off`,
            message: `${offer.title} — Use code ${offer.code}.`,
            linkUrl: offer.eventId ? `/events/${offer.eventId}` : '/events',
            eventId: offer.eventId,
          })),
        });
      }
    }

    return offer;
  },

  async updateOffer(id: string, input: UpdateOfferInput) {
    const existing = await prisma.offer.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Offer not found.', 'OFFER_NOT_FOUND');
    }

    const startsAt = input.startsAt ? new Date(input.startsAt) : existing.startsAt;
    const endsAt = input.endsAt ? new Date(input.endsAt) : existing.endsAt;
    if (startsAt >= endsAt) {
      throw new BadRequestError('INVALID_DATE_RANGE', 'endsAt must be after startsAt.');
    }

    return prisma.offer.update({
      where: { id },
      data: {
        ...(input.code !== undefined ? { code: input.code } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.discountPercent !== undefined ? { discountPercent: input.discountPercent } : {}),
        ...(input.eventId !== undefined ? { eventId: input.eventId } : {}),
        ...(input.startsAt !== undefined ? { startsAt } : {}),
        ...(input.endsAt !== undefined ? { endsAt } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      include: {
        event: { select: { id: true, name: true, eventCode: true } },
      },
    });
  },

  async toggleOffer(id: string) {
    const existing = await prisma.offer.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Offer not found.', 'OFFER_NOT_FOUND');
    }

    return prisma.offer.update({
      where: { id },
      data: { isActive: !existing.isActive },
      include: {
        event: { select: { id: true, name: true, eventCode: true } },
      },
    });
  },
};
