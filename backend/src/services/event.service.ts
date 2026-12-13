import { Event, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { BadRequestError, ConflictError, NotFoundError } from '../errors/AppError';
import { eventRepository } from '../repositories/event.repository';
import { seatHoldService } from './seatHold.service';
import {
  CreateEventInput,
  SearchEventsInput,
  UpdateEventInput,
} from '../validators/event.validator';

export const eventService = {
  async createEvent(input: CreateEventInput): Promise<Event> {
    const existing = await eventRepository.findByEventCode(input.eventCode);
    if (existing) {
      throw new ConflictError(
        'EVENT_CODE_EXISTS',
        `Event code "${input.eventCode}" is already in use.`
      );
    }

    return eventRepository.create({
      eventCode: input.eventCode,
      name: input.name,
      description: input.description ?? null,
      venue: input.venue,
      ...(input.venueId ? { venueRef: { connect: { id: input.venueId } } } : {}),
      category: input.category,
      dateTime: new Date(input.dateTime),
      ticketPrice: new Prisma.Decimal(input.ticketPrice.toFixed(2)),
      availableSeats: input.availableSeats,
      totalSeats: input.availableSeats,
      imageUrl: input.imageUrl || null,
    });
  },

  async listUpcomingEvents(): Promise<Event[]> {
    return eventRepository.findUpcoming(new Date());
  },

  async listAllEventsAdmin(): Promise<Event[]> {
    return eventRepository.findAllForAdmin();
  },

  async getEventDetails(id: string, userId: string) {
    await seatHoldService.expireStaleHolds(id);

    const event = await eventRepository.findByIdWithMeta(id, userId);
    if (!event) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    const now = new Date();
    const [globalOffers, confirmedSeatBookings, activeHoldItems] = await Promise.all([
      prisma.offer.findMany({
        where: {
          eventId: null,
          isActive: true,
          startsAt: { lte: now },
          endsAt: { gte: now },
        },
        orderBy: { discountPercent: 'desc' },
      }),
      prisma.booking.findMany({
        where: {
          eventId: id,
          status: { in: ['CONFIRMED', 'RESERVED', 'PAYMENT_PENDING'] },
        },
        select: { seatNumbers: true },
      }),
      prisma.seatHoldItem.findMany({
        where: {
          eventId: id,
          isActive: true,
          hold: { status: 'ACTIVE', expiresAt: { gt: now } },
        },
        select: { seatLabel: true },
      }),
    ]);

    const bookedSeats = confirmedSeatBookings.flatMap((b) => b.seatNumbers);
    const heldSeats = Array.from(new Set(activeHoldItems.map((i) => i.seatLabel)));

    const { wishlists, subscriptions, offers, ...baseEvent } = event;
    return {
      ...baseEvent,
      activeOffers: [...offers, ...globalOffers],
      bookedSeats,
      heldSeats,
      isWishlisted: wishlists.length > 0,
      isSubscribed: subscriptions.length > 0,
    };
  },

  async searchEvents(query: SearchEventsInput): Promise<Event[]> {
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      throw new BadRequestError(
        'INVALID_PRICE_RANGE',
        'minPrice cannot be greater than maxPrice.'
      );
    }

    if (
      query.startDate &&
      query.endDate &&
      new Date(query.startDate) > new Date(query.endDate)
    ) {
      throw new BadRequestError(
        'INVALID_DATE_RANGE',
        'startDate cannot be after endDate.'
      );
    }

    const where: Prisma.EventWhereInput = {};

    const nameTerm = query.name ?? query.q;
    if (nameTerm) {
      where.OR = [
        { name: { contains: nameTerm, mode: 'insensitive' } },
        { description: { contains: nameTerm, mode: 'insensitive' } },
        { venue: { contains: nameTerm, mode: 'insensitive' } },
        { eventCode: { contains: nameTerm, mode: 'insensitive' } },
      ];
    }

    if (query.venue) {
      where.venue = { contains: query.venue, mode: 'insensitive' };
    }

    if (query.category) {
      where.category = query.category;
    }

    const dateFilter: Prisma.DateTimeFilter = {};
    if (!query.includePast && !query.startDate) {
      dateFilter.gt = new Date();
    }
    if (query.startDate) {
      dateFilter.gte = new Date(query.startDate);
    }
    if (query.endDate) {
      const parsedEnd = new Date(query.endDate);
      // If caller passed a date-only string like YYYY-MM-DD, include the entire day
      if (/^\d{4}-\d{2}-\d{2}$/.test(query.endDate)) {
        parsedEnd.setUTCHours(23, 59, 59, 999);
      }
      dateFilter.lte = parsedEnd;
    }
    if (Object.keys(dateFilter).length > 0) {
      where.dateTime = dateFilter;
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.ticketPrice = {
        ...(query.minPrice !== undefined
          ? { gte: new Prisma.Decimal(query.minPrice.toFixed(2)) }
          : {}),
        ...(query.maxPrice !== undefined
          ? { lte: new Prisma.Decimal(query.maxPrice.toFixed(2)) }
          : {}),
      };
    }

    if (query.availableOnly) {
      where.availableSeats = { gt: 0 };
    }

    const orderMap: Record<string, Prisma.EventOrderByWithRelationInput> = {
      date_asc: { dateTime: 'asc' },
      date_desc: { dateTime: 'desc' },
      price_asc: { ticketPrice: 'asc' },
      price_desc: { ticketPrice: 'desc' },
    };
    const orderBy = (query.sortBy && orderMap[query.sortBy]) || { dateTime: 'asc' };

    return eventRepository.search(where, orderBy);
  },

  async updateEvent(id: string, input: UpdateEventInput): Promise<Event> {
    const existing = await eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    if (input.eventCode && input.eventCode !== existing.eventCode) {
      const collision = await eventRepository.findByEventCode(input.eventCode);
      if (collision) {
        throw new ConflictError(
          'EVENT_CODE_EXISTS',
          `Event code "${input.eventCode}" is already in use.`
        );
      }
    }

    const data: Prisma.EventUpdateInput = {};
    if (input.eventCode !== undefined) data.eventCode = input.eventCode;
    if (input.name !== undefined) data.name = input.name;
    if (input.description !== undefined) data.description = input.description;
    if (input.venue !== undefined) data.venue = input.venue;
    if (input.category !== undefined) data.category = input.category;
    if (input.dateTime !== undefined) data.dateTime = new Date(input.dateTime);
    if (input.ticketPrice !== undefined) {
      data.ticketPrice = new Prisma.Decimal(input.ticketPrice.toFixed(2));
    }
    if (input.availableSeats !== undefined) {
      data.availableSeats = input.availableSeats;
      if (input.availableSeats > existing.totalSeats) {
        data.totalSeats = input.availableSeats;
      }
    }
    if (input.imageUrl !== undefined) data.imageUrl = input.imageUrl || null;

    const updated = await eventRepository.update(id, data);

    // Notify confirmed ticket holders when event details change.
    const confirmedBookings = await prisma.booking.findMany({
      where: { eventId: id, status: 'CONFIRMED' },
      select: { userId: true },
      distinct: ['userId'],
    });

    if (confirmedBookings.length > 0) {
      await prisma.notification.createMany({
        data: confirmedBookings.map((b) => ({
          userId: b.userId,
          type: 'EVENT_UPDATED',
          title: 'Event Updated',
          message: `"${updated.name}" has updated event details. Please review your ticket.`,
          linkUrl: `/events/${updated.id}`,
          eventId: updated.id,
        })),
      });
    }

    return updated;
  },

  async deleteEvent(id: string): Promise<void> {
    const existing = await eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    const bookingCount = await eventRepository.countBookings(id);
    if (bookingCount > 0) {
      throw new ConflictError(
        'EVENT_HAS_BOOKINGS',
        'Cannot delete an event that already has bookings.'
      );
    }

    await eventRepository.delete(id);
  },
};
