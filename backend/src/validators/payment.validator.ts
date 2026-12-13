import { z } from 'zod';

export const createPaymentOrderSchema = z.object({
  holdId: z.string().uuid('Valid seat holdId is required'),
  offerId: z.string().uuid().optional(),
  offerCode: z.string().trim().min(1).optional(),
  attendeeName: z.string().trim().min(2).max(100).optional(),
  attendeeEmail: z.string().trim().email().optional(),
  attendeePhone: z.string().trim().min(7).max(20).optional().or(z.literal('')),
});

export const verifyPaymentSchema = z.object({
  bookingId: z.string().uuid(),
  providerOrderId: z.string().trim().min(3),
  providerPaymentId: z.string().trim().min(3),
  signature: z.string().trim().min(8),
});
