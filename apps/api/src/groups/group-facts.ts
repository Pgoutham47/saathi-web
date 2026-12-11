import type { Facts } from '../profile/facts.js';
import type { GroupKind } from '../db/schema.js';

export interface GroupForFacts {
  kind: GroupKind;
  district: string | null;
  area: 'rural' | 'urban' | null;
  formedOn: string | null;
  womenOnly: boolean;
}

export interface RecordsForFacts {
  internalLoans: number | null;
  meetingsPerMonth: number | null;
  booksUpdated: boolean | null;
}

/** Whole months from formedOn (YYYY-MM-DD) to today; null if unknown or in the future. */
export function monthsSince(formedOn: string | null, today: Date): number | null {
  const m = formedOn ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(formedOn) : null;
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  let months = (today.getUTCFullYear() - y) * 12 + (today.getUTCMonth() + 1 - mo);
  if (today.getUTCDate() < d) months -= 1;
  return months >= 0 ? months : null;
}

/**
 * The answers Saathi fills in for a group from its set-up and records, so the interview asks only what is left and the
 * scheme rules read the group. Person-only questions are skipped for a group (profile/facts.ts).
 * - An SHG is a self-help group (shg_member) for the group schemes (SHG bank linkage, Stree Shakti, Prerana).
 * - A women-only group counts as female for the women's schemes; a mixed group gives no gender, so women-only schemes don't show.
 */
export function groupFacts(group: GroupForFacts, records: RecordsForFacts | null, memberCount: number, today = new Date()): Facts {
  const facts: Facts = { applicant_type: 'group', group_kind: group.kind, group_members: Math.max(2, memberCount) };
  if (group.kind === 'shg') facts.shg_member = true;
  if (group.womenOnly) facts.gender = 'female';
  if (group.district) facts.district = group.district;
  if (group.area) facts.area = group.area;
  const months = monthsSince(group.formedOn, today);
  if (months !== null) facts.group_months_active = Math.min(600, months);
  if (records?.meetingsPerMonth !== null && records?.meetingsPerMonth !== undefined) facts.group_meets_regularly = records.meetingsPerMonth >= 1;
  if (records?.booksUpdated !== null && records?.booksUpdated !== undefined) facts.group_books_updated = records.booksUpdated;
  if (records?.internalLoans !== null && records?.internalLoans !== undefined) facts.group_internal_lending = records.internalLoans > 0;
  return facts;
}

/** What a bank looks for before lending to an SHG (NRLM grading in short): each line true, false or unknown. */
export function groupReadiness(months: number | null, records: RecordsForFacts & { meetingsLast6Months?: number | null; repayingOnTime?: boolean | null } | null) {
  return {
    activeSixMonths: months === null ? null : months >= 6,
    meetsRegularly: records?.meetingsPerMonth == null ? null : records.meetingsPerMonth >= 1,
    booksUpdated: records?.booksUpdated ?? null,
    lendsToMembers: records?.internalLoans == null ? null : records.internalLoans > 0,
    repayingOnTime: records?.repayingOnTime ?? null,
  };
}

const ROLE_ORDER = ['leader', 'secretary', 'treasurer', 'member'];
/** Members in a stable order: leader, secretary, treasurer, then members by name. */
export function byRole<T extends { role: string; name: string }>(members: T[]): T[] {
  return [...members].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || a.name.localeCompare(b.name));
}
