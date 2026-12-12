import { z } from 'zod';

export const createOfferSchema = z.object({
  code: z.string().trim().min(2).max(40).transform((v) => v.toUpperCase()),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional(),
  discountPercent: z.coerce.number().int().min(1).max(90),
  eventId: z.string().uuid().optional().nullable(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  isActive: z.boolean().optional(),
});

export const updateOfferSchema = z.object({
  code: z.string().trim().min(2).max(40).transform((v) => v.toUpperCase()).optional(),
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  discountPercent: z.coerce.number().int().min(1).max(90).optional(),
  eventId: z.string().uuid().optional().nullable(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
  isActive: z.boolean().optional(),
});

export type CreateOfferInput = z.infer<typeof createOfferSchema>;
export type UpdateOfferInput = z.infer<typeof updateOfferSchema>;
