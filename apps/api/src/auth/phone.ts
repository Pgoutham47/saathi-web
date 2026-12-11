/**
 * An Indian mobile number in one form, +91 and 10 digits, or null if it isn't one.
 * Accepts spaces, dashes and a leading +91, 91 or 0.
 */
export function normalizePhone(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const digits = input.replace(/[\s()-]/g, '').replace(/^\+?91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
}
