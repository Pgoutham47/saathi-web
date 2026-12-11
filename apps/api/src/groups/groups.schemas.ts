import { z } from 'zod';
import { normalizePhone } from '../auth/phone.js';
import { GROUP_KINDS, GROUP_MEMBER_ROLES } from '../db/schema.js';
import { KARNATAKA_DISTRICTS } from '../profile/facts.js';

export const phoneSchema = z
  .string()
  .max(20)
  .transform((value, ctx) => {
    const normalized = normalizePhone(value);
    if (!normalized) {
      ctx.addIssue({ code: 'custom', message: 'Enter a 10-digit Indian mobile number' });
      return z.NEVER;
    }
    return normalized;
  });

const districts = KARNATAKA_DISTRICTS.map((d) => d.value) as [string, ...string[]];
const rupees = z.number().int().min(0).max(100_000_000).nullable().optional();

const memberSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(80),
  role: z.enum(GROUP_MEMBER_ROLES),
});

export const recordsSchema = z.object({
  savings: rupees,
  internalLoans: rupees,
  meetingsPerMonth: z.number().int().min(0).max(31).nullable().optional(),
  meetingsLast6Months: z.number().int().min(0).max(200).nullable().optional(),
  booksUpdated: z.boolean().nullable().optional(),
  repayingOnTime: z.boolean().nullable().optional(),
});

export const groupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  kind: z.enum(GROUP_KINDS),
  district: z.enum(districts),
  area: z.enum(['rural', 'urban']).optional(),
  /** YYYY-MM or YYYY-MM-DD; stored as the 1st of the month when only the month is known. */
  formedOn: z
    .string()
    .regex(/^\d{4}-\d{2}(-\d{2})?$/)
    .transform((v) => (v.length === 7 ? `${v}-01` : v))
    .optional(),
  womenOnly: z.boolean(),
  federationCode: z.string().trim().max(60).optional(),
  socialCategory: z.enum(['general', 'obc', 'sc', 'st']).optional(),
  members: z.array(memberSchema).min(2).max(60),
  records: recordsSchema.optional(),
});
export type GroupBody = z.infer<typeof groupSchema>;

export const groupUpdateSchema = groupSchema.partial();
export type GroupUpdateBody = z.infer<typeof groupUpdateSchema>;

export const memberCodeSchema = z.object({ phone: phoneSchema });
export const memberVerifySchema = z.object({ phone: phoneSchema, code: z.string().max(12) });
export const helperPhoneSchema = z.object({ phone: phoneSchema });
