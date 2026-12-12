import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../errors/AppError';
import { generateBookingReference } from '../utils/bookingReference';
import { BookTicketsInput } from '../validators/booking.validator';
import { emailService } from './email.service';

export function calculateDiscountedTotal(
  unitPrice: Prisma.Decimal,
  tickets: number,
  discountPercent: number
): Prisma.Decimal {
  const gross = unitPrice.mul(tickets);
  if (discountPercent <= 0) {
    return gross.toDecimalPlaces(2);
  }
  const multiplier = new Prisma.Decimal(100 - discountPercent).div(100);
  return gross.mul(multiplier).toDecimalPlaces(2);
}

async function notifyRestockSubscribers(
  tx: Prisma.TransactionClient,
  eventId: string,
  eventName: string,
  availabilityVersion: number
): Promise<void> {
  const subscribers = await tx.eventSubscription.findMany({
    where: {
      eventId,
      active: true,
      OR: [
        { lastNotifiedVersion: null },
        { lastNotifiedVersion: { lt: availabilityVersion } },
      ],
    },
    select: { id: true, userId: true },
  });

  if (subscribers.length === 0) return;

  const dedupeKey = `avail:${eventId}:v${availabilityVersion}`;
  await tx.notification.createMany({
    data: subscribers.map((sub) => ({
      userId: sub.userId,
      type: 'TICKET_AVAILABLE',
      title: 'Tickets Available Again',
      message: `Seats are now available for "${eventName}". Tickets are first-come, first-served and not reserved.`,
      linkUrl: `/events/${eventId}`,
      eventId,
      dedupeKey,
    })),
    skipDuplicates: true,
  });

  await tx.eventSubscription.updateMany({
    where: { id: { in: subscribers.map((s) => s.id) } },
    data: { lastNotifiedVersion: availabilityVersion },
  });
}

export const bookingService = {
  async bookTickets(userId: string, eventId: string, input: BookTicketsInput) {
    return prisma.$transaction(async (tx) => {
      const now = new Date();

      // Atomic conditional decrement prevents overbooking under concurrent requests.
      const decremented = await tx.event.updateMany({
        where: {
          id: eventId,
          availableSeats: { gte: input.tickets },
          dateTime: { gt: now },
        },
        data: {
          availableSeats: { decrement: input.tickets },
        },
      });

      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) {
        throw new NotFoundError('Event not found.', 'EVENT_NOT_FOUND');
      }

      if (decremented.count === 0) {
        if (event.dateTime <= now) {
          throw new BadRequestError(
            'EVENT_ALREADY_STARTED',
            'Cannot book tickets for an event that has already started or passed.'
          );
        }
        throw new ConflictError(
          'INSUFFICIENT_SEATS',
          `Only ${event.availableSeats} seat(s) available for this event.`
        );
      }

      let appliedOfferId: string | null = null;
      let discountPercent = 0;

      if (input.offerId || input.offerCode) {
        const offer = await tx.offer.findFirst({
          where: input.offerId
            ? { id: input.offerId }
            : { code: input.offerCode!.toUpperCase() },
        });

        if (!offer) {
          throw new NotFoundError('Offer not found.', 'OFFER_NOT_FOUND');
        }
        if (!offer.isActive || offer.startsAt > now || offer.endsAt < now) {
          throw new BadRequestError(
            'OFFER_NOT_ELIGIBLE',
            'This offer is inactive or outside its valid date range.'
          );
        }
        if (offer.eventId && offer.eventId !== eventId) {
          throw new BadRequestError(
            'OFFER_NOT_ELIGIBLE',
            'This offer does not apply to the selected event.'
          );
        }

        appliedOfferId = offer.id;
        discountPercent = offer.discountPercent;
      }

      const totalPrice = calculateDiscountedTotal(
        event.ticketPrice,
        input.tickets,
        discountPercent
      );

      const seatNumbers = input.seatNumbers
        ? Array.from(new Set(input.seatNumbers.map((s) => s.trim().toUpperCase())))
        : [];

      if (seatNumbers.length > 0) {
        if (seatNumbers.length !== input.tickets) {
          throw new BadRequestError(
            'SEAT_COUNT_MISMATCH',
            `Selected ${seatNumbers.length} seat(s), but ticket count is ${input.tickets}.`
          );
        }

        const taken = await tx.booking.findMany({
          where: {
            eventId,
            status: 'CONFIRMED',
            seatNumbers: { hasSome: seatNumbers },
          },
          select: { seatNumbers: true },
        });

        if (taken.length > 0) {
          const takenSet = new Set(taken.flatMap((b) => b.seatNumbers));
          const conflicts = seatNumbers.filter((s) => takenSet.has(s));
          throw new ConflictError(
            'SEAT_ALREADY_TAKEN',
            `Seat(s) ${conflicts.join(', ')} are already booked. Please choose other seats.`
          );
        }
      }

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { name: true, email: true },
      });

      const booking = await tx.booking.create({
        data: {
          bookingReference: generateBookingReference(),
          userId,
          eventId,
          offerId: appliedOfferId,
          tickets: input.tickets,
          seatNumbers,
          attendeeName: input.attendeeName ?? user?.name ?? null,
          attendeeEmail: input.attendeeEmail ?? user?.email ?? null,
          attendeePhone: input.attendeePhone || null,
          unitPriceSnapshot: event.ticketPrice,
          discountPercentSnapshot: discountPercent,
          totalPrice,
          status: 'CONFIRMED',
        },
        include: {
          event: true,
          offer: true,
        },
      });

      await tx.notification.create({
        data: {
          userId,
          type: 'BOOKING_CONFIRMED',
          title: 'Booking Confirmed',
          message: `Confirmed ${input.tickets} ticket(s) for "${event.name}" (Ref: ${booking.bookingReference}).`,
          linkUrl: '/bookings',
          eventId,
        },
      });

      return booking;
    }, { timeout: 20000, maxWait: 10000 });
  },

  async addSeats(eventId: string, seats: number) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.event.findUnique({ where: { id: eventId } });
      if (!existing) {
        throw new NotFoundError('Event not found.', 'EVENT_NOT_FOUND');
      }

      const wasSoldOut = existing.availableSeats === 0;
      const updated = await tx.event.update({
        where: { id: eventId },
        data: {
          availableSeats: { increment: seats },
          totalSeats: { increment: seats },
          ...(wasSoldOut ? { availabilityVersion: { increment: 1 } } : {}),
        },
      });

      if (wasSoldOut) {
        await notifyRestockSubscribers(
          tx,
          updated.id,
          updated.name,
          updated.availabilityVersion
        );
      }

      return updated;
    });
  },

  async getMyBookings(userId: string) {
    return prisma.booking.findMany({
      where: { userId },
      include: {
        event: true,
        offer: true,
      },
      orderBy: { bookedAt: 'desc' },
    });
  },

  async cancelBooking(userId: string, bookingId: string) {
    return prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });

      if (!booking) {
        throw new NotFoundError('Booking not found.', 'BOOKING_NOT_FOUND');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('You can only cancel your own bookings.');
      }

      const now = new Date();
      if (booking.event.dateTime <= now) {
        throw new BadRequestError(
          'EVENT_ALREADY_STARTED',
          'Cannot cancel a booking after the event has started.'
        );
      }

      // Atomic conditional status transition prevents double-cancellation seat inflation.
      const cancelled = await tx.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: 'CONFIRMED',
        },
        data: {
          status: 'CANCELLED',
          cancelledAt: now,
        },
      });

      if (cancelled.count === 0) {
        throw new ConflictError(
          'ALREADY_CANCELLED',
          'This booking has already been cancelled.'
        );
      }

      const wasSoldOut = booking.event.availableSeats === 0;
      const updatedEvent = await tx.event.update({
        where: { id: booking.eventId },
        data: {
          availableSeats: { increment: booking.tickets },
          ...(wasSoldOut ? { availabilityVersion: { increment: 1 } } : {}),
        },
      });

      await tx.notification.create({
        data: {
          userId,
          type: 'BOOKING_CANCELLED',
          title: 'Booking Cancelled',
          message: `Cancelled ${booking.tickets} ticket(s) for "${booking.event.name}" (Ref: ${booking.bookingReference}).`,
          linkUrl: '/bookings',
          eventId: booking.eventId,
        },
      });

      if (wasSoldOut) {
        await notifyRestockSubscribers(
          tx,
          updatedEvent.id,
          updatedEvent.name,
          updatedEvent.availabilityVersion
        );
      }

      return tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true, offer: true },
      });
    }, { timeout: 20000, maxWait: 10000 });
  },

  async emailBookingTicket(userId: string, bookingId: string) {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        event: true,
        user: { select: { name: true, email: true } },
      },
    });

    if (!booking) {
      throw new NotFoundError('Booking not found.', 'BOOKING_NOT_FOUND');
    }
    if (booking.userId !== userId) {
      throw new ForbiddenError('You can only email your own bookings.');
    }

    const recipient = booking.attendeeEmail || booking.user.email;
    return emailService.sendTicketConfirmation({
      recipient,
      bookingReference: booking.bookingReference,
      eventName: booking.event.name,
      venue: booking.event.venue,
      dateTime: booking.event.dateTime,
      tickets: booking.tickets,
      seatNumbers: booking.seatNumbers,
      totalPrice: booking.totalPrice.toString(),
      attendeeName: booking.attendeeName || booking.user.name,
      status: booking.status,
    });
  },
};
