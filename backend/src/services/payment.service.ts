import crypto from 'crypto';
import {
  BookingStatus,
  PaymentStatus,
  Prisma,
  RefundStatus,
  SeatHoldStatus,
  SeatStatus,
  TicketStatus,
} from '@prisma/client';
import { prisma } from '../config/prisma';
import { assertValidBookingTransition } from '../domain/bookingStateMachine';
import { assertValidPaymentTransition } from '../domain/paymentStateMachine';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../errors/AppError';
import { paymentGateway } from '../infrastructure/payments/gateway';
import {
  bookingOutcomeTotal,
  paymentOutcomeTotal,
} from '../infrastructure/observability/metrics';
import { auditService } from './audit.service';
import {
  calculateDiscountedTotal,
  createBookingWithTicketsInTx,
  resolveOfferDiscountInTx,
} from './bookingCore.helper';
import { seatHoldService } from './seatHold.service';

export const paymentService = {
  async createOrder(
    userId: string,
    input: {
      holdId: string;
      offerId?: string;
      offerCode?: string;
      attendeeName?: string;
      attendeeEmail?: string;
      attendeePhone?: string;
    }
  ) {
    const holdMeta = await prisma.seatHold.findUnique({
      where: { id: input.holdId },
      select: { id: true, userId: true, eventId: true },
    });
    if (!holdMeta) {
      throw new NotFoundError('Seat hold not found.', 'HOLD_NOT_FOUND');
    }
    if (holdMeta.userId !== userId) {
      throw new ForbiddenError('You can only create a payment order for your own hold.');
    }

    await seatHoldService.expireStaleHolds(holdMeta.eventId);

    // Pre-compute authoritative price + booking inside transaction, then create order
    const result = await prisma.$transaction(
      async (tx) => {
        const now = new Date();
        const hold = await tx.seatHold.findUnique({
          where: { id: input.holdId },
          include: { items: true, event: true },
        });
        if (!hold) {
          throw new NotFoundError('Seat hold not found.', 'HOLD_NOT_FOUND');
        }
        if (hold.status === SeatHoldStatus.EXPIRED || hold.expiresAt <= now) {
          throw new ConflictError('HOLD_EXPIRED', 'Your seat hold has expired.');
        }

        const converted = await tx.seatHold.updateMany({
          where: {
            id: hold.id,
            userId,
            status: SeatHoldStatus.ACTIVE,
            expiresAt: { gt: now },
          },
          data: { status: SeatHoldStatus.CONVERTED },
        });
        if (converted.count === 0) {
          throw new ConflictError('HOLD_NOT_ACTIVE', 'Seat hold is no longer active.');
        }

        await tx.seatHoldItem.updateMany({
          where: { holdId: hold.id, isActive: true },
          data: { isActive: false },
        });

        const { discountPercent } = await resolveOfferDiscountInTx(
          tx,
          hold.event.id,
          now,
          input.offerId,
          input.offerCode
        );
        const authoritativeTotal = calculateDiscountedTotal(
          hold.event.ticketPrice,
          hold.seatCount,
          discountPercent
        );

        const booking = await createBookingWithTicketsInTx(tx, {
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
          status: BookingStatus.PAYMENT_PENDING,
          now,
        });

        const amountInMinorUnits = Math.round(Number(authoritativeTotal) * 100);
        const gatewayOrder = await paymentGateway.createOrder({
          amountInMinorUnits,
          currency: 'INR',
          receipt: booking.bookingReference,
        });

        const payment = await tx.payment.create({
          data: {
            bookingId: booking.id,
            userId,
            provider: gatewayOrder.provider,
            providerOrderId: gatewayOrder.providerOrderId,
            currency: gatewayOrder.currency,
            amount: authoritativeTotal,
            status: PaymentStatus.CREATED,
          },
        });

        await auditService.log(
          {
            userId,
            action: 'PAYMENT_ORDER_CREATED',
            resourceType: 'Payment',
            resourceId: payment.id,
            metadata: {
              bookingId: booking.id,
              amount: authoritativeTotal.toString(),
              provider: gatewayOrder.provider,
            },
          },
          tx
        );

        return {
          booking,
          payment,
          gateway: {
            provider: gatewayOrder.provider,
            orderId: gatewayOrder.providerOrderId,
            amountInMinorUnits: gatewayOrder.amountInMinorUnits,
            currency: gatewayOrder.currency,
            sandboxMode: gatewayOrder.sandboxMode,
          },
        };
      },
      { timeout: 20000, maxWait: 10000 }
    );

    return result;
  },

  async confirmCapturedPaymentInTx(
    tx: Prisma.TransactionClient,
    paymentId: string,
    providerPaymentId: string
  ) {
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: {
        booking: {
          include: { event: true, items: true },
        },
      },
    });
    if (!payment) {
      throw new NotFoundError('Payment record not found.', 'PAYMENT_NOT_FOUND');
    }

    if (payment.status === PaymentStatus.CAPTURED && payment.booking.status === BookingStatus.CONFIRMED) {
      return {
        alreadyConfirmed: true,
        payment,
        booking: payment.booking,
      };
    }

    assertValidPaymentTransition(payment.status, PaymentStatus.CAPTURED);
    assertValidBookingTransition(payment.booking.status, BookingStatus.CONFIRMED);

    const updatedPayment = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: PaymentStatus.CAPTURED,
        providerPaymentId,
      },
    });

    const updatedBooking = await tx.booking.update({
      where: { id: payment.bookingId },
      data: { status: BookingStatus.CONFIRMED },
      include: { event: true, offer: true },
    });

    const seatIds = payment.booking.items
      .map((i) => i.seatId)
      .filter((sid): sid is string => Boolean(sid));
    if (seatIds.length > 0) {
      await tx.seat.updateMany({
        where: { id: { in: seatIds }, status: SeatStatus.HELD },
        data: { status: SeatStatus.BOOKED },
      });
    }

    // Issue normalized tickets if not yet generated
    const existingTickets = await tx.ticket.count({
      where: { bookingId: payment.bookingId },
    });
    if (existingTickets === 0) {
      for (const item of payment.booking.items) {
        const ticketCode = `TKT-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
        const qrPayload = JSON.stringify({
          ref: payment.booking.bookingReference,
          ticketCode,
          eventId: payment.booking.eventId,
          seat: item.seatLabel,
        });
        await tx.ticket.create({
          data: {
            bookingId: payment.bookingId,
            bookingItemId: item.id,
            eventId: payment.booking.eventId,
            userId: payment.userId,
            ticketCode,
            qrPayload,
            seatLabel: item.seatLabel,
            status: TicketStatus.VALID,
          },
        });
      }
    }

    await tx.notification.create({
      data: {
        userId: payment.userId,
        type: 'BOOKING_CONFIRMED',
        title: 'Payment Confirmed & Tickets Issued',
        message: `Confirmed ${payment.booking.tickets} ticket(s) for "${payment.booking.event.name}" (Ref: ${payment.booking.bookingReference}).`,
        linkUrl: '/bookings',
        eventId: payment.booking.eventId,
      },
    });

    await tx.outboxEvent.create({
      data: {
        aggregateType: 'Booking',
        aggregateId: payment.bookingId,
        eventType: 'BOOKING_TICKET_DISPATCH',
        payload: {
          bookingId: payment.bookingId,
          userId: payment.userId,
          eventId: payment.booking.eventId,
        },
        status: 'PENDING',
      },
    });

    await auditService.log(
      {
        userId: payment.userId,
        action: 'PAYMENT_CAPTURED',
        resourceType: 'Payment',
        resourceId: payment.id,
        metadata: { bookingId: payment.bookingId, providerPaymentId },
      },
      tx
    );

    paymentOutcomeTotal.inc({ provider: payment.provider, outcome: 'captured' });
    bookingOutcomeTotal.inc({ outcome: 'confirmed' });

    return {
      alreadyConfirmed: false,
      payment: updatedPayment,
      booking: updatedBooking,
    };
  },

  async failPaymentInTx(
    tx: Prisma.TransactionClient,
    paymentId: string,
    reason?: string
  ) {
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: { booking: { include: { items: true } } },
    });
    if (!payment) return null;

    if (payment.status === PaymentStatus.FAILED) {
      return { alreadyFailed: true, payment, booking: payment.booking };
    }

    assertValidPaymentTransition(payment.status, PaymentStatus.FAILED);
    assertValidBookingTransition(payment.booking.status, BookingStatus.PAYMENT_FAILED);

    const updatedPayment = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: PaymentStatus.FAILED,
        failureReason: reason ?? 'Payment failed at gateway.',
      },
    });

    const updatedBooking = await tx.booking.update({
      where: { id: payment.bookingId },
      data: { status: BookingStatus.PAYMENT_FAILED },
    });

    await tx.bookingItem.updateMany({
      where: { bookingId: payment.bookingId, isActive: true },
      data: { isActive: false },
    });

    const seatIds = payment.booking.items
      .map((i) => i.seatId)
      .filter((sid): sid is string => Boolean(sid));
    if (seatIds.length > 0) {
      await tx.seat.updateMany({
        where: { id: { in: seatIds }, status: { in: [SeatStatus.HELD, SeatStatus.BOOKED] } },
        data: { status: SeatStatus.AVAILABLE },
      });
    }

    await tx.event.updateMany({
      where: { id: payment.booking.eventId },
      data: { availableSeats: { increment: payment.booking.tickets } },
    });

    await auditService.log(
      {
        userId: payment.userId,
        action: 'PAYMENT_FAILED',
        resourceType: 'Payment',
        resourceId: payment.id,
        metadata: { bookingId: payment.bookingId, reason },
      },
      tx
    );

    return { alreadyFailed: false, payment: updatedPayment, booking: updatedBooking };
  },

  async verifyPayment(
    userId: string,
    input: {
      bookingId: string;
      providerOrderId: string;
      providerPaymentId: string;
      signature: string;
    }
  ) {
    const payment = await prisma.payment.findUnique({
      where: { providerOrderId: input.providerOrderId },
    });
    if (!payment || payment.bookingId !== input.bookingId) {
      throw new NotFoundError('Payment order not found.', 'PAYMENT_NOT_FOUND');
    }
    if (payment.userId !== userId) {
      throw new ForbiddenError('You can only verify your own payment.');
    }

    const isValid = paymentGateway.verifyCallbackSignature({
      providerOrderId: input.providerOrderId,
      providerPaymentId: input.providerPaymentId,
      signature: input.signature,
    });
    if (!isValid) {
      throw new UnauthorizedError(
        'Invalid payment signature.',
        'PAYMENT_SIGNATURE_INVALID'
      );
    }

    return prisma.$transaction(
      async (tx) => this.confirmCapturedPaymentInTx(tx, payment.id, input.providerPaymentId),
      { timeout: 20000, maxWait: 10000 }
    );
  },

  async handleWebhook(
    rawBody: string,
    signature: string | undefined,
    payload: {
      eventId?: string;
      eventType?: string;
      providerOrderId?: string;
      providerPaymentId?: string;
      reason?: string;
    }
  ) {
    if (!signature || !paymentGateway.verifyWebhookSignature(rawBody, signature)) {
      throw new UnauthorizedError(
        'Invalid webhook signature.',
        'WEBHOOK_SIGNATURE_INVALID'
      );
    }

    const eventId = payload.eventId || crypto.createHash('sha256').update(rawBody).digest('hex');
    const eventType = payload.eventType || 'unknown';
    const providerOrderId = payload.providerOrderId;

    // Deduplicate webhook delivery via DB unique constraint
    try {
      await prisma.paymentWebhookEvent.create({
        data: {
          provider: 'EVENTORA_GATEWAY',
          eventId,
          eventType,
          providerOrderId: providerOrderId ?? null,
          signatureVerified: true,
          payload: JSON.parse(rawBody || '{}') as Prisma.InputJsonValue,
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return { processed: true, deduplicated: true, eventId };
      }
      throw err;
    }

    if (!providerOrderId) {
      return { processed: true, deduplicated: false, eventId };
    }

    const payment = await prisma.payment.findUnique({ where: { providerOrderId } });
    if (payment) {
      await prisma.$transaction(
        async (tx) => {
          if (eventType === 'payment.captured') {
            await this.confirmCapturedPaymentInTx(
              tx,
              payment.id,
              payload.providerPaymentId || `pay_wh_${crypto.randomBytes(6).toString('hex')}`
            );
          } else if (eventType === 'payment.failed') {
            await this.failPaymentInTx(tx, payment.id, payload.reason);
          }
          await tx.paymentWebhookEvent.update({
            where: { eventId },
            data: { processedAt: new Date() },
          });
        },
        { timeout: 20000, maxWait: 10000 }
      );
    }

    return { processed: true, deduplicated: false, eventId };
  },

  async getStatusByOrderId(userId: string, providerOrderId: string) {
    const payment = await prisma.payment.findUnique({
      where: { providerOrderId },
      include: {
        booking: {
          include: {
            event: true,
            ticketsList: true,
          },
        },
        refunds: true,
      },
    });
    if (!payment) {
      throw new NotFoundError('Payment order not found.', 'PAYMENT_NOT_FOUND');
    }
    if (payment.userId !== userId) {
      throw new ForbiddenError('You can only view your own payment status.');
    }
    return { payment, booking: payment.booking };
  },

  async processRefundInTx(
    tx: Prisma.TransactionClient,
    paymentId: string,
    bookingId: string,
    amount: Prisma.Decimal,
    userId: string,
    reason?: string
  ) {
    const providerRefundId = `rfnd_${crypto.randomBytes(6).toString('hex')}`;
    const refund = await tx.refund.create({
      data: {
        paymentId,
        bookingId,
        providerRefundId,
        amount,
        reason: reason ?? 'Booking cancelled by customer',
        status: RefundStatus.PROCESSED,
        processedAt: new Date(),
      },
    });

    await tx.payment.update({
      where: { id: paymentId },
      data: { status: PaymentStatus.REFUNDED },
    });

    await auditService.log(
      {
        userId,
        action: 'PAYMENT_REFUNDED',
        resourceType: 'Refund',
        resourceId: refund.id,
        metadata: { paymentId, bookingId, amount: amount.toString() },
      },
      tx
    );

    return refund;
  },
};
