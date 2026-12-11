import { normalizePhone } from './phone.js';

/**
 * The account a sign-in request names: the phone number or the staff email in its body, or '' if none.
 * Used to rate-limit guesses per account, not only per IP address (many people share one mobile network address).
 */
export function accountKey(req: { body?: { phone?: unknown; email?: unknown } }): string {
  const phone = normalizePhone(req.body?.phone);
  if (phone) return phone;
  const email = req.body?.email;
  return typeof email === 'string' ? email.trim().normalize('NFC').toLowerCase() : '';
}
