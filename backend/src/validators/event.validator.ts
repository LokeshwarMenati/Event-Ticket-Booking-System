import { EventCategory } from '@prisma/client';
import { z } from 'zod';

const categorySchema = z.preprocess(
  (val) => (typeof val === 'string' ? val.trim().toUpperCase() : val),
  z.nativeEnum(EventCategory)
);

const validDateString = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Valid ISO date or dateTime is required',
  });

const imageUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => val === '' || val.startsWith('/') || /^https?:\/\/.+/i.test(val),
    { message: 'Invalid image URL' }
  );

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(2, 'Event code is required').max(50),
  name: z.string().trim().min(2, 'Event name is required').max(150),
  description: z.string().trim().max(2000).optional(),
  venue: z.string().trim().min(2, 'Venue is required').max(200),
  venueId: z.string().uuid().optional(),
  category: categorySchema,
  dateTime: validDateString,
  ticketPrice: z.coerce.number().min(0, 'Ticket price cannot be negative'),
  availableSeats: z.coerce.number().int('Available seats must be a whole number').min(0),
  imageUrl: imageUrlSchema.optional(),
});

export const updateEventSchema = z
  .object({
    eventCode: z.string().trim().min(2).max(50).optional(),
    name: z.string().trim().min(2).max(150).optional(),
    description: z.string().trim().max(2000).optional().nullable(),
    venue: z.string().trim().min(2).max(200).optional(),
    category: categorySchema.optional(),
    dateTime: validDateString.optional(),
    ticketPrice: z.coerce.number().min(0).optional(),
    availableSeats: z.coerce.number().int().min(0).optional(),
    imageUrl: imageUrlSchema.optional().nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

export const searchEventsSchema = z.object({
  q: z.string().trim().optional(),
  name: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  category: categorySchema.optional(),
  startDate: validDateString.optional(),
  endDate: validDateString.optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  includePast: z
    .preprocess((val) => val === 'true' || val === true, z.boolean())
    .optional(),
  availableOnly: z
    .preprocess((val) => val === 'true' || val === true, z.boolean())
    .optional(),
  sortBy: z.enum(['date_asc', 'date_desc', 'price_asc', 'price_desc']).optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventsInput = z.infer<typeof searchEventsSchema>;
