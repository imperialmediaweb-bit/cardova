import { z } from 'zod';
import { FEATURES } from './features';

const cents = z.number().int().min(0).max(10_000_000);

export const createPlanSchema = z.object({
  name: z.string().trim().min(2).max(40),
  description: z.string().trim().max(160).default(''),
  monthlyPrice: cents,
  annualPrice: cents,
  /** Null means unlimited. */
  cardLimit: z.number().int().min(1).max(100_000).nullable(),
  features: z.array(z.enum(FEATURES)).default([]),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

export const updatePlanSchema = z.object({
  name: createPlanSchema.shape.name.optional(),
  description: z.string().trim().max(160).optional(),
  monthlyPrice: cents.optional(),
  annualPrice: cents.optional(),
  cardLimit: createPlanSchema.shape.cardLimit.optional(),
  features: z.array(z.enum(FEATURES)).optional(),
  active: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

export type CreatePlanInput = z.infer<typeof createPlanSchema>;
export type UpdatePlanInput = z.infer<typeof updatePlanSchema>;
