import { z } from 'zod';

export const createHoldSchema = z
  .object({
    seatLabels: z.array(z.string().trim().min(1).max(16)).min(1).optional(),
    tickets: z.coerce.number().int().min(1).max(20).optional(),
    ttlMinutes: z.coerce.number().int().min(1).max(15).optional(),
  })
  .refine((data) => (data.seatLabels && data.seatLabels.length > 0) || (data.tickets && data.tickets >= 1), {
    message: 'Provide either seatLabels or tickets count.',
  });

export const confirmHoldSchema = z.object({
  offerId: z.string().uuid().optional(),
  offerCode: z.string().trim().min(1).optional(),
  attendeeName: z.string().trim().min(2).max(100).optional(),
  attendeeEmail: z.string().trim().email().optional(),
  attendeePhone: z.string().trim().min(7).max(20).optional().or(z.literal('')),
});

export const createVenueSchema = z.object({
  name: z.string().trim().min(2).max(150),
  city: z.string().trim().min(2).max(100),
  address: z.string().trim().max(250).optional(),
  totalCapacity: z.coerce.number().int().min(1),
});
