import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ invalid_type_error: 'tickets must be a whole number' })
    .int('tickets must be a whole number')
    .min(1, 'tickets must be at least 1'),
  offerId: z.string().uuid().optional(),
  offerCode: z.string().trim().min(1).optional(),
  attendeeName: z.string().trim().min(2, 'Attendee name must be at least 2 characters').max(100).optional(),
  attendeeEmail: z.string().trim().email('Invalid attendee email').optional(),
  attendeePhone: z.string().trim().min(7, 'Invalid phone number').max(20).optional().or(z.literal('')),
  seatNumbers: z.array(z.string().trim().min(1).max(16)).optional(),
});

export const addSeatsSchema = z.object({
  seats: z
    .number({ invalid_type_error: 'seats must be a whole number' })
    .int('seats must be a whole number')
    .min(1, 'seats must be at least 1'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
