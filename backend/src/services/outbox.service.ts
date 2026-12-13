import { OutboxEvent, OutboxStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { logger } from '../infrastructure/observability/logger';
import { QUEUE_NAMES, queueProducer } from '../infrastructure/queues/bullmq';
import { emailService } from './email.service';
import { seatHoldService } from './seatHold.service';

export interface OutboxDispatchInput {
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  payload: Record<string, unknown>;
  maxAttempts?: number;
}

async function handleOutboxEvent(event: OutboxEvent): Promise<void> {
  const payload = (event.payload ?? {}) as Record<string, unknown>;

  switch (event.eventType) {
    case 'OFFER_PROMOTION_CREATED': {
      const offerId = String(payload.offerId ?? event.aggregateId);
      const offer = await prisma.offer.findUnique({ where: { id: offerId } });
      if (!offer || !offer.isActive) return;

      const users = await prisma.user.findMany({
        where: { role: 'USER' },
        select: { id: true },
      });
      if (users.length === 0) return;

      await prisma.notification.createMany({
        data: users.map((u) => ({
          userId: u.id,
          type: 'OFFER_PROMOTION',
          title: `New Offer: ${offer.discountPercent}% Off`,
          message: `${offer.title} — Use code ${offer.code}.`,
          linkUrl: offer.eventId ? `/events/${offer.eventId}` : '/events',
          eventId: offer.eventId,
          dedupeKey: `offer:${offer.id}`,
        })),
        skipDuplicates: true,
      });
      return;
    }

    case 'BOOKING_TICKET_DISPATCH': {
      const bookingId = String(payload.bookingId ?? event.aggregateId);
      const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: {
          event: true,
          user: { select: { name: true, email: true } },
        },
      });
      if (!booking) return;

      const recipient = booking.attendeeEmail || booking.user.email;
      await emailService.sendTicketConfirmation({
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
      return;
    }

    case 'SEAT_HOLD_CLEANUP': {
      await seatHoldService.expireStaleHolds();
      return;
    }

    default:
      throw new Error(`Unsupported outbox eventType: ${event.eventType}`);
  }
}

export const outboxService = {
  async enqueueInTx(tx: Prisma.TransactionClient, input: OutboxDispatchInput) {
    return tx.outboxEvent.create({
      data: {
        aggregateType: input.aggregateType,
        aggregateId: input.aggregateId,
        eventType: input.eventType,
        payload: JSON.parse(JSON.stringify(input.payload)) as Prisma.InputJsonValue,
        status: OutboxStatus.PENDING,
        maxAttempts: input.maxAttempts ?? 5,
      },
    });
  },

  async processPending(limit = 50): Promise<{
    processedCount: number;
    failedCount: number;
    deadLetterCount: number;
  }> {
    const now = new Date();
    const dueEvents = await prisma.outboxEvent.findMany({
      where: {
        status: { in: [OutboxStatus.PENDING, OutboxStatus.FAILED] },
        nextAttemptAt: { lte: now },
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });

    let processedCount = 0;
    let failedCount = 0;
    let deadLetterCount = 0;

    for (const evt of dueEvents) {
      const claimed = await prisma.outboxEvent.updateMany({
        where: {
          id: evt.id,
          status: { in: [OutboxStatus.PENDING, OutboxStatus.FAILED] },
        },
        data: { status: OutboxStatus.PROCESSING },
      });
      if (claimed.count === 0) continue;

      try {
        await handleOutboxEvent(evt);
        await queueProducer.enqueue(
          QUEUE_NAMES.NOTIFICATIONS,
          evt.eventType,
          (evt.payload ?? {}) as Record<string, unknown>,
          `outbox:${evt.id}`
        );
        await prisma.outboxEvent.update({
          where: { id: evt.id },
          data: {
            status: OutboxStatus.PROCESSED,
            processedAt: new Date(),
            lastError: null,
          },
        });
        processedCount += 1;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Outbox processing error';
        const nextAttempts = evt.attempts + 1;
        const exhausted = nextAttempts >= evt.maxAttempts;
        const backoffMs = Math.min(60000, Math.pow(2, nextAttempts) * 1000);

        await prisma.outboxEvent.update({
          where: { id: evt.id },
          data: {
            status: exhausted ? OutboxStatus.DEAD_LETTER : OutboxStatus.FAILED,
            attempts: nextAttempts,
            nextAttemptAt: new Date(Date.now() + backoffMs),
            lastError: message,
          },
        });

        if (exhausted) {
          deadLetterCount += 1;
          await queueProducer.enqueue(
            QUEUE_NAMES.DEAD_LETTER,
            evt.eventType,
            { outboxId: evt.id, error: message, payload: evt.payload },
            `dlq:${evt.id}`
          );
          logger.error(
            { outboxId: evt.id, eventType: evt.eventType, error: message },
            'Outbox event exhausted retries and moved to DEAD_LETTER'
          );
        } else {
          failedCount += 1;
        }
      }
    }

    return { processedCount, failedCount, deadLetterCount };
  },
};
