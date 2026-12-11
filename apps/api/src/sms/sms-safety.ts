/**
 * What an SMS may never carry. SMS is not private (it shows on the lock screen, other people read the phone), so a
 * reminder only says that something is waiting and to open Saathi. Checked on every message before it is sent.
 */
export type UnsafeReason = 'empty' | 'too_long' | 'long_number' | 'money' | 'link';

const MAX_LENGTH = 320;

export function smsTextProblem(text: string): UnsafeReason | null {
  if (!text.trim()) return 'empty';
  if (text.length > MAX_LENGTH) return 'too_long';
  // Any run of 5 or more digits, also with spaces, dots or dashes between them: Aadhaar (12), phone (10), account
  // numbers, PAN digits, amounts like 50000 or 1,74,000.
  const digitsOnly = text.replace(/(?<=\d)[\s.,\-/]+(?=\d)/g, '');
  if (/\d{5,}/.test(digitsOnly)) return 'long_number';
  // Money: ₹, Rs, INR, rupees, lakh, and the same words in Kannada and Hindi.
  if (/₹|\brs\.?\s*\d|\binr\b|rupee|\blakh|\bcrore|ರೂ|ರೂಪಾಯಿ|ಲಕ್ಷ|रुपय|रुपए|लाख|करोड़/i.test(text)) return 'money';
  // Links: people are taught never to tap links in SMS; Saathi texts never carry one.
  if (/https?:|www\.|\.(com|in|org|net)\b/i.test(text)) return 'link';
  return null;
}

export class UnsafeSmsError extends Error {
  constructor(readonly reason: UnsafeReason) {
    super(`SMS refused: ${reason}`);
    this.name = 'UnsafeSmsError';
  }
}

export function assertSafeSms(text: string) {
  const problem = smsTextProblem(text);
  if (problem) throw new UnsafeSmsError(problem);
}
