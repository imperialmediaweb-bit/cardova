import { z } from 'zod';
import { registerSchema } from '../auth/auth.schema';
import { SCOPES } from './permissions';

const id = z.string().min(1).max(60);
const optionalId = id.nullable().optional();

const website = z
  .string()
  .trim()
  .max(200)
  .refine((value) => !value || /^https?:\/\/\S+\.\S+$/.test(value), 'Start with https://');

export const createCompanySchema = z.object({
  name: z.string().trim().min(1, 'Company name is required').max(100),
});

export const updateCompanySchema = z.object({
  name: z.string().trim().min(1, 'Company name is required').max(100).optional(),
  website: website.optional(),
  primaryColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Use a color like #1f6feb')
    .nullable()
    .optional(),
  cardTheme: z.enum(['minimal', 'bold', 'glass', 'neon', 'sunset', 'ocean']).nullable().optional(),
  applyBranding: z.boolean().optional(),
});

const personFields = {
  name: z.string().trim().min(1, 'Name is required').max(100),
  jobTitle: z.string().trim().max(100).optional(),
  role: z.enum(['admin', 'employee']).optional(),
  permissions: z.array(z.string().max(40)).max(20).optional(),
  scope: z.enum(SCOPES).optional(),
  departmentId: optionalId,
  locationId: optionalId,
};

export const inviteSchema = z.object({
  ...personFields,
  email: z.string().trim().toLowerCase().email('Invalid email address').max(200),
  /** An unassigned company card to hand over, or "new" to create one. */
  cardId: optionalId,
  /** Clears the previous person's details from an existing card. */
  resetCard: z.boolean().optional(),
});

export const updateMemberSchema = z.object({
  ...personFields,
  name: personFields.name.optional(),
  active: z.boolean().optional(),
});

export const createCompanyCardSchema = z.object({
  displayName: z.string().trim().min(1, 'Name is required').max(100),
  memberId: optionalId,
});

export const assignCardSchema = z.object({
  memberId: id.nullable(),
  /** Clears the previous person's details and puts the new name on the card. */
  reset: z.boolean().optional(),
});

export const structureSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  address: z.string().trim().max(200).optional(),
});

export const leadFilterSchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  cardId: id.optional(),
  search: z.string().trim().max(100).optional(),
  unread: z.enum(['true', 'false']).optional(),
});

export const joinSchema = registerSchema.pick({ name: true, password: true });

export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;
export type InviteInput = z.infer<typeof inviteSchema>;
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;
export type LeadFilter = z.infer<typeof leadFilterSchema>;
