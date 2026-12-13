import crypto from 'crypto';
import { BookingStatus, Prisma, SeatStatus } from '@prisma/client';
import { BadRequestError, NotFoundError } from '../errors/AppError';
import { generateBookingReference } from '../utils/bookingReference';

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

export async function ensureSeatsExistInTx(
  tx: Prisma.TransactionClient,
  eventId: string,
  labels: string[]
) {
  if (labels.length === 0) return [];
  const normalized = Array.from(new Set(labels.map((l) => l.trim().toUpperCase())));

  const existing = await tx.seat.findMany({
    where: { eventId, label: { in: normalized } },
    orderBy: { label: 'asc' },
  });

  if (existing.length === normalized.length) {
    return existing;
  }

  const existingSet = new Set(existing.map((s) => s.label));
  const missing = normalized.filter((label) => !existingSet.has(label));

  await tx.seat.createMany({
    data: missing.map((label) => {
      const match = /^([A-Z]+)?(\d+)$/.exec(label);
      return {
        eventId,
        label,
        rowLabel: match?.[1] || 'R1',
        seatNumber: match?.[2] ? Number(match[2]) : 1,
        status: SeatStatus.AVAILABLE,
      };
    }),
    skipDuplicates: true,
  });

  return tx.seat.findMany({
    where: { eventId, label: { in: normalized } },
    orderBy: { label: 'asc' },
  });
}

export async function resolveOfferDiscountInTx(
  tx: Prisma.TransactionClient,
  eventId: string,
  now: Date,
  offerId?: string,
  offerCode?: string
): Promise<{ appliedOfferId: string | null; discountPercent: number }> {
  if (!offerId && !offerCode) {
    return { appliedOfferId: null, discountPercent: 0 };
  }

  const offer = await tx.offer.findFirst({
    where: offerId ? { id: offerId } : { code: offerCode!.toUpperCase() },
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

  return { appliedOfferId: offer.id, discountPercent: offer.discountPercent };
}

export async function createBookingWithTicketsInTx(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    event: { id: string; name: string; ticketPrice: Prisma.Decimal };
    tickets: number;
    seats: Array<{ id: string; label: string }>;
    seatLabelsFallback: string[];
    offerId?: string;
    offerCode?: string;
    attendeeName?: string;
    attendeeEmail?: string;
    attendeePhone?: string;
    seatHoldId?: string;
    status?: BookingStatus;
    now: Date;
  }
) {
  const { appliedOfferId, discountPercent } = await resolveOfferDiscountInTx(
    tx,
    params.event.id,
    params.now,
    params.offerId,
    params.offerCode
  );

  const totalPrice = calculateDiscountedTotal(
    params.event.ticketPrice,
    params.tickets,
    discountPercent
  );

  const user = await tx.user.findUnique({
    where: { id: params.userId },
    select: { name: true, email: true },
  });

  const seatLabels =
    params.seats.length > 0
      ? params.seats.map((s) => s.label)
      : params.seatLabelsFallback;

  const bookingReference = generateBookingReference();
  const status = params.status ?? BookingStatus.CONFIRMED;

  const booking = await tx.booking.create({
    data: {
      bookingReference,
      userId: params.userId,
      eventId: params.event.id,
      offerId: appliedOfferId,
      tickets: params.tickets,
      seatNumbers: seatLabels,
      seatHoldId: params.seatHoldId ?? null,
      attendeeName: params.attendeeName ?? user?.name ?? null,
      attendeeEmail: params.attendeeEmail ?? user?.email ?? null,
      attendeePhone: params.attendeePhone || null,
      unitPriceSnapshot: params.event.ticketPrice,
      discountPercentSnapshot: discountPercent,
      totalPrice,
      status,
    },
    include: {
      event: true,
      offer: true,
    },
  });

  for (let i = 0; i < params.tickets; i++) {
    const seat = params.seats[i] ?? null;
    const seatLabel = seat?.label ?? params.seatLabelsFallback[i] ?? `GA-${i + 1}`;

    const item = await tx.bookingItem.create({
      data: {
        bookingId: booking.id,
        eventId: params.event.id,
        seatId: seat?.id ?? null,
        seatLabel,
        unitPrice: params.event.ticketPrice,
        isActive: status === BookingStatus.CONFIRMED || status === BookingStatus.PAYMENT_PENDING || status === BookingStatus.RESERVED,
      },
    });

    if (status === BookingStatus.CONFIRMED) {
      const ticketCode = `TKT-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
      const qrPayload = JSON.stringify({
        ref: booking.bookingReference,
        ticketCode,
        eventId: params.event.id,
        seat: seatLabel,
      });

      await tx.ticket.create({
        data: {
          bookingId: booking.id,
          bookingItemId: item.id,
          eventId: params.event.id,
          userId: params.userId,
          ticketCode,
          qrPayload,
          seatLabel,
          status: 'VALID',
        },
      });
    }
  }

  if (status === BookingStatus.CONFIRMED) {
    await tx.notification.create({
      data: {
        userId: params.userId,
        type: 'BOOKING_CONFIRMED',
        title: 'Booking Confirmed',
        message: `Confirmed ${params.tickets} ticket(s) for "${params.event.name}" (Ref: ${booking.bookingReference}).`,
        linkUrl: '/bookings',
        eventId: params.event.id,
      },
    });

    await tx.outboxEvent.create({
      data: {
        aggregateType: 'Booking',
        aggregateId: booking.id,
        eventType: 'BOOKING_TICKET_DISPATCH',
        payload: {
          bookingId: booking.id,
          userId: params.userId,
          eventId: params.event.id,
        },
        status: 'PENDING',
      },
    });
  }

  return booking;
}
