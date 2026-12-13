import { SeatHoldStatus, SeatStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../errors/AppError';
import { auditService } from './audit.service';
import {
  createBookingWithTicketsInTx,
  ensureSeatsExistInTx,
} from './bookingCore.helper';
import { computeRequestHash, idempotencyService } from './idempotency.service';
import { broadcastEventSeatSnapshot, realtimeEmitter } from '../infrastructure/realtime/socket';
import {
  bookingOutcomeTotal,
  seatHoldExpirationTotal,
} from '../infrastructure/observability/metrics';

export const DEFAULT_HOLD_TTL_MINUTES = 5;

export interface CreateHoldInput {
  seatLabels?: string[];
  tickets?: number;
  ttlMinutes?: number;
}

export interface ConfirmHoldInput {
  offerId?: string;
  offerCode?: string;
  attendeeName?: string;
  attendeeEmail?: string;
  attendeePhone?: string;
}

export const seatHoldService = {
  async expireStaleHolds(eventId?: string): Promise<number> {
    const now = new Date();
    const expiredCandidates = await prisma.seatHold.findMany({
      where: {
        status: SeatHoldStatus.ACTIVE,
        expiresAt: { lte: now },
        ...(eventId ? { eventId } : {}),
      },
      include: { items: true },
      take: 100,
    });

    if (expiredCandidates.length === 0) return 0;

    let expiredCount = 0;

    for (const candidate of expiredCandidates) {
      const transitioned = await prisma.$transaction(
        async (tx) => {
          const updated = await tx.seatHold.updateMany({
            where: {
              id: candidate.id,
              status: SeatHoldStatus.ACTIVE,
              expiresAt: { lte: now },
            },
            data: { status: SeatHoldStatus.EXPIRED },
          });

          if (updated.count === 0) {
            return false;
          }

          await tx.seatHoldItem.updateMany({
            where: { holdId: candidate.id, isActive: true },
            data: { isActive: false },
          });

          const seatIds = candidate.items.map((item) => item.seatId);
          if (seatIds.length > 0) {
            await tx.seat.updateMany({
              where: { id: { in: seatIds }, status: SeatStatus.HELD },
              data: { status: SeatStatus.AVAILABLE },
            });
          }

          await tx.event.updateMany({
            where: { id: candidate.eventId },
            data: { availableSeats: { increment: candidate.seatCount } },
          });

          await auditService.log(
            {
              userId: candidate.userId,
              action: 'SEAT_HOLD_EXPIRED',
              resourceType: 'SeatHold',
              resourceId: candidate.id,
              metadata: { eventId: candidate.eventId, seatCount: candidate.seatCount },
            },
            tx
          );

          return true;
        },
        { timeout: 20000, maxWait: 10000 }
      );

      if (transitioned) {
        expiredCount += 1;
      }
    }

    if (expiredCount > 0) {
      seatHoldExpirationTotal.inc(expiredCount);
    }

    return expiredCount;
  },

  async createHold(userId: string, eventId: string, input: CreateHoldInput) {
    await this.expireStaleHolds(eventId);

    const uniqueLabels = input.seatLabels
      ? Array.from(new Set(input.seatLabels.map((l) => l.trim().toUpperCase()).filter(Boolean)))
      : [];

    const seatCount = uniqueLabels.length > 0 ? uniqueLabels.length : (input.tickets ?? 0);
    if (seatCount < 1) {
      throw new BadRequestError(
        'INVALID_HOLD_QUANTITY',
        'Provide at least one seat label or ticket quantity.'
      );
    }

    if (uniqueLabels.length > 0 && input.tickets && uniqueLabels.length !== input.tickets) {
      throw new BadRequestError(
        'SEAT_COUNT_MISMATCH',
        `Selected ${uniqueLabels.length} seat(s), but ticket count is ${input.tickets}.`
      );
    }

    const ttlMinutes = input.ttlMinutes ?? DEFAULT_HOLD_TTL_MINUTES;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMinutes * 60 * 1000);

    const createdHold = await prisma.$transaction(
      async (tx) => {
        const decremented = await tx.event.updateMany({
          where: {
            id: eventId,
            availableSeats: { gte: seatCount },
            dateTime: { gt: now },
          },
          data: {
            availableSeats: { decrement: seatCount },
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
              'Cannot hold seats for an event that has already started.'
            );
          }
          throw new ConflictError(
            'SEATS_UNAVAILABLE',
            `Only ${event.availableSeats} seat(s) available for this event.`
          );
        }

        let claimedSeats: Array<{ id: string; label: string }> = [];

        if (uniqueLabels.length > 0) {
          const seatRows = await ensureSeatsExistInTx(tx, eventId, uniqueLabels);
          const seatIds = seatRows.map((s) => s.id);

          const claimed = await tx.seat.updateMany({
            where: {
              id: { in: seatIds },
              status: SeatStatus.AVAILABLE,
            },
            data: { status: SeatStatus.HELD },
          });

          if (claimed.count !== uniqueLabels.length) {
            throw new ConflictError(
              'SEATS_UNAVAILABLE',
              'One or more selected seats are already held or booked.'
            );
          }

          claimedSeats = seatRows.map((s) => ({ id: s.id, label: s.label }));
        }

        const hold = await tx.seatHold.create({
          data: {
            userId,
            eventId,
            seatCount,
            status: SeatHoldStatus.ACTIVE,
            expiresAt,
            items: {
              create: claimedSeats.map((seat) => ({
                seatId: seat.id,
                eventId,
                seatLabel: seat.label,
                isActive: true,
              })),
            },
          },
          include: {
            items: true,
            event: true,
          },
        });

        await auditService.log(
          {
            userId,
            action: 'SEAT_HOLD_CREATED',
            resourceType: 'SeatHold',
            resourceId: hold.id,
            metadata: { eventId, seatCount, seatLabels: uniqueLabels },
          },
          tx
        );

        return hold;
      },
      { timeout: 20000, maxWait: 10000 }
    );
    void broadcastEventSeatSnapshot(eventId);
    return createdHold;
  },

  async getHold(userId: string, holdId: string) {
    await this.expireStaleHolds();

    const hold = await prisma.seatHold.findUnique({
      where: { id: holdId },
      include: { items: true, event: true, booking: true },
    });
    if (!hold) {
      throw new NotFoundError('Seat hold not found.', 'HOLD_NOT_FOUND');
    }
    if (hold.userId !== userId) {
      throw new ForbiddenError('You can only access your own seat holds.');
    }
    return hold;
  },

  async listMyHolds(userId: string) {
    await this.expireStaleHolds();
    return prisma.seatHold.findMany({
      where: { userId, status: SeatHoldStatus.ACTIVE },
      include: { items: true, event: true },
      orderBy: { createdAt: 'desc' },
    });
  },

  async releaseHold(userId: string, holdId: string) {
    const releasedHold = await prisma.$transaction(
      async (tx) => {
        const hold = await tx.seatHold.findUnique({
          where: { id: holdId },
          include: { items: true },
        });
        if (!hold) {
          throw new NotFoundError('Seat hold not found.', 'HOLD_NOT_FOUND');
        }
        if (hold.userId !== userId) {
          throw new ForbiddenError('You can only release your own seat holds.');
        }

        const released = await tx.seatHold.updateMany({
          where: { id: holdId, status: SeatHoldStatus.ACTIVE },
          data: { status: SeatHoldStatus.RELEASED },
        });

        if (released.count === 0) {
          throw new ConflictError(
            'HOLD_NOT_ACTIVE',
            `Hold is already ${hold.status.toLowerCase()}.`
          );
        }

        await tx.seatHoldItem.updateMany({
          where: { holdId, isActive: true },
          data: { isActive: false },
        });

        const seatIds = hold.items.map((item) => item.seatId);
        if (seatIds.length > 0) {
          await tx.seat.updateMany({
            where: { id: { in: seatIds }, status: SeatStatus.HELD },
            data: { status: SeatStatus.AVAILABLE },
          });
        }

        await tx.event.updateMany({
          where: { id: hold.eventId },
          data: { availableSeats: { increment: hold.seatCount } },
        });

        await auditService.log(
          {
            userId,
            action: 'SEAT_HOLD_RELEASED',
            resourceType: 'SeatHold',
            resourceId: holdId,
          },
          tx
        );

        return tx.seatHold.findUnique({
          where: { id: holdId },
          include: { items: true },
        });
      },
      { timeout: 20000, maxWait: 10000 }
    );
    if (releasedHold) {
      void broadcastEventSeatSnapshot(releasedHold.eventId);
    }
    return releasedHold;
  },

  async confirmHold(
    userId: string,
    holdId: string,
    input: ConfirmHoldInput,
    idempotencyKey?: string
  ) {
    const scope = `HOLD_CONFIRM:${holdId}`;
    const requestHash = computeRequestHash({ holdId, ...input });

    if (idempotencyKey) {
      const cached = await idempotencyService.findExisting(
        userId,
        scope,
        idempotencyKey,
        requestHash
      );
      if (cached) {
        return cached.responseBody;
      }
    }

    const holdMeta = await prisma.seatHold.findUnique({
      where: { id: holdId },
      select: { id: true, userId: true, eventId: true },
    });
    if (!holdMeta) {
      throw new NotFoundError('Seat hold not found.', 'HOLD_NOT_FOUND');
    }
    if (holdMeta.userId !== userId) {
      throw new ForbiddenError('You can only confirm your own seat holds.');
    }

    // Expire any stale holds BEFORE confirming so lapsed holds cleanly restore inventory.
    await this.expireStaleHolds(holdMeta.eventId);

    const booking = await prisma.$transaction(
      async (tx) => {
        const now = new Date();
        const hold = await tx.seatHold.findUnique({
          where: { id: holdId },
          include: { items: true, event: true },
        });

        if (!hold) {
          throw new NotFoundError('Seat hold not found.', 'HOLD_NOT_FOUND');
        }
        if (hold.status === SeatHoldStatus.EXPIRED || hold.expiresAt <= now) {
          throw new ConflictError(
            'HOLD_EXPIRED',
            'Your seat hold has expired. Please select seats again.'
          );
        }

        const converted = await tx.seatHold.updateMany({
          where: {
            id: holdId,
            userId,
            status: SeatHoldStatus.ACTIVE,
            expiresAt: { gt: now },
          },
          data: { status: SeatHoldStatus.CONVERTED },
        });

        if (converted.count === 0) {
          throw new ConflictError(
            'HOLD_NOT_ACTIVE',
            `Seat hold cannot be confirmed (status: ${hold.status}).`
          );
        }

        await tx.seatHoldItem.updateMany({
          where: { holdId, isActive: true },
          data: { isActive: false },
        });

        const seatIds = hold.items.map((item) => item.seatId);
        if (seatIds.length > 0) {
          const bookedSeats = await tx.seat.updateMany({
            where: { id: { in: seatIds }, status: SeatStatus.HELD },
            data: { status: SeatStatus.BOOKED },
          });
          if (bookedSeats.count !== seatIds.length) {
            throw new ConflictError(
              'SEATS_UNAVAILABLE',
              'One or more held seats are no longer available.'
            );
          }
        }

        const createdBooking = await createBookingWithTicketsInTx(tx, {
          userId,
          event: {
            id: hold.event.id,
            name: hold.event.name,
            ticketPrice: hold.event.ticketPrice,
          },
          tickets: hold.seatCount,
          seats: hold.items.map((item) => ({ id: item.seatId, label: item.seatLabel })),
          seatLabelsFallback: hold.items.map((item) => item.seatLabel),
          offerId: input.offerId,
          offerCode: input.offerCode,
          attendeeName: input.attendeeName,
          attendeeEmail: input.attendeeEmail,
          attendeePhone: input.attendeePhone,
          seatHoldId: hold.id,
          now,
        });

        await auditService.log(
          {
            userId,
            action: 'BOOKING_CONFIRMED_FROM_HOLD',
            resourceType: 'Booking',
            resourceId: createdBooking.id,
            metadata: { holdId: hold.id, tickets: hold.seatCount },
          },
          tx
        );

        const responsePayload = { booking: createdBooking };
        if (idempotencyKey) {
          await idempotencyService.saveInTx(tx, {
            userId,
            scope,
            key: idempotencyKey,
            requestHash,
            statusCode: 201,
            responseBody: responsePayload,
          });
        }

        return responsePayload;
      },
      { timeout: 20000, maxWait: 10000 }
    );

    void broadcastEventSeatSnapshot(holdMeta.eventId);
    realtimeEmitter.emitUserNotification(userId, { type: 'BOOKING_CONFIRMED' });
    bookingOutcomeTotal.inc({ outcome: 'confirmed' });
    return booking;
  },
};
