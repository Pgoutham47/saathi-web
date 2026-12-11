import { createHash } from 'node:crypto';

/** Reading amounts, dates and names the way Indian bank statements write them. */

export interface Amount {
  paise: number;
  /** "Cr" / "Dr" written next to the amount, when there is one. */
  side: 'cr' | 'dr' | null;
}

/** "1,25,000.50", "500.00 (Cr)", "Rs. 300", "-45.00" → paise. Empty or "-" → null. */
export function parseAmount(raw: string | undefined): Amount | null {
  if (!raw) return null;
  let s = raw.trim();
  if (!s || s === '-' || s === '--') return null;
  let side: Amount['side'] = null;
  // Anchored at the end with no leading run of spaces: the old pattern took minutes on a long cell of spaces (ReDoS).
  const sideMatch = /(cr|dr)\.?\s*\)?$/i.exec(s);
  if (sideMatch) {
    side = sideMatch[1].toLowerCase() as 'cr' | 'dr';
    s = s.slice(0, sideMatch.index).replace(/[\s(]+$/, '');
  }
  s = s.replace(/₹|\bINR\b|\bRs\.?/gi, '').replace(/[,\s]/g, '');
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  if (s.startsWith('-')) {
    negative = true;
    s = s.slice(1);
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  const paise = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  return { paise: negative ? -paise : paise, side: side ?? (negative ? 'dr' : null) };
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

/** "1 Jun 2026", "01-Jun-26", "01-06-2026 10:22:31", "01/06/26", "Jun 01, 2026", "2026-06-01" → "2026-06-01" (day first, as in India). */
export function parseDate(raw: string | undefined): string | null {
  if (!raw) return null;
  const s = raw.trim();
  let day: number, month: number, year: number;
  let m = /^(\d{1,2})[\s\-/.]+([A-Za-z]{3})[A-Za-z]*[\s\-/.,]+(\d{2,4})\b/.exec(s);
  if (m) {
    day = Number(m[1]);
    month = MONTHS[m[2].toLowerCase()] ?? 0;
    year = Number(m[3]);
  } else if ((m = /^([A-Za-z]{3})[A-Za-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/.exec(s))) {
    // "Dec 07, 2026": month first, as the PhonePe app writes it.
    day = Number(m[2]);
    month = MONTHS[m[1].toLowerCase()] ?? 0;
    year = Number(m[3]);
  } else if ((m = /^(\d{4})-(\d{2})-(\d{2})\b/.exec(s))) {
    [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  } else if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/.exec(s))) {
    [day, month, year] = [Number(m[1]), Number(m[2]), Number(m[3])];
  } else return null;
  if (year < 100) year += 2000;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (!month || date.getUTCDate() !== day || date.getUTCMonth() !== month - 1 || year < 2000 || year > 2100) return null;
  return date.toISOString().slice(0, 10);
}

const TITLES = new Set(['MR', 'MRS', 'MS', 'MISS', 'SMT', 'SHRI', 'SRI', 'SMTI', 'KUM', 'KUMARI', 'DR', 'MASTER', 'M/S', 'MS.']);

/** Upper case letters and spaces, titles (Mr, Smt, Shri…) removed. */
export function normalizeName(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/M\/S\.?/g, ' ')
    .replace(/[^A-Z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !TITLES.has(w))
    .join(' ');
}

/**
 * Does the name on the statement belong to the applicant? Every word of the shorter name must be found in the longer
 * one (an initial matches a word starting with it), and at least one real word (3+ letters) must match.
 */
export function namesMatch(a: string, b: string): boolean {
  const [short, long] = [normalizeName(a).split(' '), normalizeName(b).split(' ')].sort((x, y) => x.length - y.length);
  if (!short[0] || !long[0]) return false;
  const pool = [...long];
  let fullWords = 0;
  for (const word of short) {
    const i = pool.findIndex((w) => w === word || (word.length === 1 && w.startsWith(word)) || (w.length === 1 && word.startsWith(w)));
    if (i < 0) return false;
    if (word.length >= 3 && pool[i] === word) fullWords++;
    pool.splice(i, 1);
  }
  return fullWords > 0;
}

/** Stricter: the same person (every full word of both names present in the other). Used to spot own transfers. */
export function sameName(a: string, b: string): boolean {
  const words = (s: string) => normalizeName(s).split(' ').filter((w) => w.length > 1);
  const [x, y] = [words(a), words(b)];
  return x.length > 0 && y.length > 0 && x.every((w) => y.includes(w)) && y.every((w) => x.includes(w));
}

/** A short hash for the other party, so payers can be counted without keeping their names. */
export function partyKey(raw: string): string {
  const key = raw.includes('@') ? raw.trim().toLowerCase() : normalizeName(raw);
  return createHash('sha256').update(key).digest('hex').slice(0, 16);
}

/** "RAMESH KUMAR" → "R… K…"; "ramesh@okaxis" → "ra…@okaxis". */
export function maskParty(raw: string): string {
  if (raw.includes('@')) {
    const [user, handle] = raw.trim().split('@');
    return `${user.slice(0, 2)}…@${handle}`;
  }
  return normalizeName(raw)
    .split(' ')
    .filter(Boolean)
    .map((w) => `${w[0]}…`)
    .join(' ');
}

/** The month of a date: "2026-06-01" → "2026-06". */
export const monthOf = (date: string) => date.slice(0, 7);

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}
