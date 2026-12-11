/**
 * Aadhaar numbers: checked, then reduced to the last 4 digits at once.
 * The full number is never stored, logged or returned; it lives only in memory while a document is checked.
 */

// Verhoeff tables (UIDAI uses the Verhoeff check digit for the 12th digit).
const D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];
const INV = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9];

function verhoeffValid(digits: string) {
  let c = 0;
  digits.split('').reverse().forEach((d, i) => (c = D[c][P[i % 8][Number(d)]]));
  return c === 0;
}

/** The check digit to append to these digits (used by tests to make valid numbers). */
export function verhoeffDigit(digits: string) {
  let c = 0;
  digits.split('').reverse().forEach((d, i) => (c = D[c][P[(i + 1) % 8][Number(d)]]));
  return String(INV[c]);
}

/** A real Aadhaar number: 12 digits, not starting with 0 or 1, with a valid check digit. Spaces and dashes are ignored. */
export function isValidAadhaar(raw: string) {
  const digits = raw.replace(/[\s-]/g, '');
  return /^[2-9]\d{11}$/.test(digits) && verhoeffValid(digits);
}

/** The last 4 digits, or null if it is not a valid Aadhaar number. */
export function aadhaarLast4(raw: string): string | null {
  const digits = raw.replace(/[\s-]/g, '');
  return isValidAadhaar(digits) ? digits.slice(-4) : null;
}

/** How Saathi shows an Aadhaar number everywhere: XXXX XXXX 1234. */
export const maskedAadhaar = (last4: string) => `XXXX XXXX ${last4}`;

/** Hides anything that looks like an Aadhaar number in free text (keeps the last 4 digits). */
export function redactAadhaar(text: string) {
  return text.replace(/(?<!\d)[2-9]\d{3}[\s-]?\d{4}[\s-]?(\d{4})(?!\d)/g, (_, last4: string) => maskedAadhaar(last4));
}
