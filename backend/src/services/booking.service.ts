import { BookingStatus, Prisma, SeatStatus, TicketStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../errors/AppError';
import { assertValidBookingTransition } from '../domain/bookingStateMachine';
import { BookTicketsInput } from '../validators/booking.validator';
import { auditService } from './audit.service';
import {
  calculateDiscountedTotal,
  createBookingWithTicketsInTx,
  ensureSeatsExistInTx,
} from './bookingCore.helper';
import { emailService } from './email.service';
import { computeRequestHash, idempotencyService } from './idempotency.service';
import { paymentService } from './payment.service';
import { seatHoldService } from './seatHold.service';
import { broadcastEventSeatSnapshot, realtimeEmitter } from '../infrastructure/realtime/socket';
import { bookingOutcomeTotal } from '../infrastructure/observability/metrics';

export { calculateDiscountedTotal };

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
  async bookTickets(
    userId: string,
    eventId: string,
    input: BookTicketsInput,
    idempotencyKey?: string
  ) {
    const scope = `BOOK_EVENT:${eventId}`;
    const requestHash = computeRequestHash({ eventId, ...input });

    if (idempotencyKey) {
      const cached = await idempotencyService.findExisting(
        userId,
        scope,
        idempotencyKey,
        requestHash
      );
      if (cached && cached.responseBody && typeof cached.responseBody === 'object') {
        const body = cached.responseBody as { booking?: unknown };
        if (body.booking) return body.booking;
      }
    }

    await seatHoldService.expireStaleHolds(eventId);

    const createdBooking = await prisma.$transaction(async (tx) => {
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

      const seatNumbers = input.seatNumbers
        ? Array.from(new Set(input.seatNumbers.map((s) => s.trim().toUpperCase())))
        : [];

      let claimedSeats: Array<{ id: string; label: string }> = [];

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
            status: { in: ['CONFIRMED', 'PAYMENT_PENDING', 'RESERVED'] },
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

        const seatRows = await ensureSeatsExistInTx(tx, eventId, seatNumbers);
        const claimed = await tx.seat.updateMany({
          where: {
            id: { in: seatRows.map((s) => s.id) },
            status: SeatStatus.AVAILABLE,
          },
          data: { status: SeatStatus.BOOKED },
        });

        if (claimed.count !== seatNumbers.length) {
          throw new ConflictError(
            'SEAT_ALREADY_TAKEN',
            'One or more selected seats are currently held or booked. Please choose other seats.'
          );
        }

        claimedSeats = seatRows.map((s) => ({ id: s.id, label: s.label }));
      }

      const booking = await createBookingWithTicketsInTx(tx, {
        userId,
        event: {
          id: event.id,
          name: event.name,
          ticketPrice: event.ticketPrice,
        },
        tickets: input.tickets,
        seats: claimedSeats,
        seatLabelsFallback: seatNumbers,
        offerId: input.offerId,
        offerCode: input.offerCode,
        attendeeName: input.attendeeName,
        attendeeEmail: input.attendeeEmail,
        attendeePhone: input.attendeePhone,
        now,
      });

      await auditService.log(
        {
          userId,
          action: 'BOOKING_CREATED',
          resourceType: 'Booking',
          resourceId: booking.id,
          metadata: { eventId, tickets: input.tickets, seatNumbers },
        },
        tx
      );

      if (idempotencyKey) {
        await idempotencyService.saveInTx(tx, {
          userId,
          scope,
          key: idempotencyKey,
          requestHash,
          statusCode: 201,
          responseBody: { booking },
        });
      }

      return booking;
    }, { timeout: 20000, maxWait: 10000 });
    void broadcastEventSeatSnapshot(eventId);
    realtimeEmitter.emitUserNotification(userId, { type: 'BOOKING_CONFIRMED' });
    bookingOutcomeTotal.inc({ outcome: 'confirmed' });
    return createdBooking;
  },

  async addSeats(eventId: string, seats: number) {
    const updatedEvent = await prisma.$transaction(async (tx) => {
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
    void broadcastEventSeatSnapshot(eventId);
    return updatedEvent;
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
    const cancelledBooking = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true, payment: true },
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

      if (booking.status === BookingStatus.CANCELLED || booking.status === BookingStatus.REFUNDED) {
        throw new ConflictError(
          'ALREADY_CANCELLED',
          'This booking has already been cancelled.'
        );
      }

      const isPaidCaptured = booking.payment?.status === 'CAPTURED';
      const targetStatus = isPaidCaptured ? BookingStatus.REFUNDED : BookingStatus.CANCELLED;

      assertValidBookingTransition(booking.status, targetStatus);

      // Atomic conditional status transition prevents double-cancellation seat inflation.
      const cancelled = await tx.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: { in: [BookingStatus.CONFIRMED, BookingStatus.RESERVED, BookingStatus.PAYMENT_PENDING] },
        },
        data: {
          status: targetStatus,
          cancelledAt: now,
        },
      });

      if (cancelled.count === 0) {
        throw new ConflictError(
          'ALREADY_CANCELLED',
          'This booking has already been cancelled.'
        );
      }

      if (isPaidCaptured && booking.payment) {
        await paymentService.processRefundInTx(
          tx,
          booking.payment.id,
          booking.id,
          booking.payment.amount,
          userId
        );
      }

      const bookingItems = await tx.bookingItem.findMany({
        where: { bookingId, isActive: true },
        select: { seatId: true },
      });

      await tx.bookingItem.updateMany({
        where: { bookingId, isActive: true },
        data: { isActive: false },
      });

      await tx.ticket.updateMany({
        where: { bookingId, status: TicketStatus.VALID },
        data: { status: TicketStatus.CANCELLED, cancelledAt: now },
      });

      const seatIds = bookingItems
        .map((i) => i.seatId)
        .filter((sid): sid is string => Boolean(sid));
      if (seatIds.length > 0) {
        await tx.seat.updateMany({
          where: { id: { in: seatIds }, status: SeatStatus.BOOKED },
          data: { status: SeatStatus.AVAILABLE },
        });
      } else if (booking.seatNumbers.length > 0) {
        await tx.seat.updateMany({
          where: {
            eventId: booking.eventId,
            label: { in: booking.seatNumbers },
            status: SeatStatus.BOOKED,
          },
          data: { status: SeatStatus.AVAILABLE },
        });
      }

      await auditService.log(
        {
          userId,
          action: 'BOOKING_CANCELLED',
          resourceType: 'Booking',
          resourceId: bookingId,
          metadata: { eventId: booking.eventId, restoredTickets: booking.tickets },
        },
        tx
      );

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
    if (cancelledBooking) {
      void broadcastEventSeatSnapshot(cancelledBooking.eventId);
      realtimeEmitter.emitUserNotification(userId, { type: 'BOOKING_CANCELLED' });
      bookingOutcomeTotal.inc({ outcome: 'cancelled' });
    }
    return cancelledBooking;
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
