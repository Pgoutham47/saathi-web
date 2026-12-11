import { z } from 'zod';
import { LANGUAGES } from '../db/schema.js';
import { normalizePhone } from './phone.js';

const phone = z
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

export const phoneCodeRequestSchema = z.object({ phone, language: z.enum(LANGUAGES).optional() });
export type PhoneCodeRequest = z.infer<typeof phoneCodeRequestSchema>;

export const phoneCodeVerifySchema = z.object({ phone, code: z.string().max(12), language: z.enum(LANGUAGES).optional() });
export type PhoneCodeVerify = z.infer<typeof phoneCodeVerifySchema>;

export const staffSignInSchema = z.object({ email: z.email().max(200), password: z.string().max(200) });
export type StaffSignIn = z.infer<typeof staffSignInSchema>;
