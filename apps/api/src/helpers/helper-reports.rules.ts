import { z } from 'zod';

/** An owner says a helper asked them for money. linkId null: "someone else". Amount in rupees, if known. */
export const reportSchema = z.object({
  linkId: z.uuid().nullable().default(null),
  amount: z.number().int().min(1).max(10_000_000).nullable().default(null),
  note: z
    .string()
    .trim()
    .max(300)
    .transform((s) => s || null)
    .nullable()
    .default(null),
});
export type ReportBody = z.infer<typeof reportSchema>;

/** At most this many reports from one owner in a day, on top of the per-address rate limit. */
export const REPORTS_PER_DAY = 5;
