import type { ReadinessBand } from '../readiness/score.js';
import { groupBy, mean, pct, quantile, round1 } from './stats.js';

/**
 * The monthly fairness report: for files received in a month, by gender, region (district, village or town) and social
 * category, how often files are approved, how the scores are spread, how many are marked ready, the days to a decision,
 * and how often ready files repay on time. Groups are only shown with enough files that no person can be picked out.
 * Protected attributes are used here only to check fairness, never in the score.
 */

export const FAIRNESS = {
  /** A group (or a rate's denominator) smaller than this is not shown. */
  minGroup: 10,
  /** A gap between two shown groups larger than this many percentage points is flagged for investigation. */
  gapPoints: 10,
};

/** applicant: a person or a group (Phase 6), on their own or with a helper, so their results can be compared too. */
export const FAIRNESS_DIMENSIONS = ['gender', 'area', 'district', 'social_category', 'applicant'] as const;
export type FairnessDimension = (typeof FAIRNESS_DIMENSIONS)[number];

export const APPROVED_STATUSES = ['approved', 'offer_pending', 'offer_accepted', 'offer_declined', 'loan_given', 'subsidy_approved', 'subsidy_released'];

export interface FairnessRow {
  receivedAt: Date;
  decidedAt: Date | null;
  status: string;
  score: number;
  band: ReadinessBand;
  /** Worst repayment outcome recorded so far (late if any checkpoint was late), null if none. */
  repayment: 'on_time' | 'late' | null;
  groups: Partial<Record<FairnessDimension, string>>;
}

export interface GroupFigures {
  group: string;
  suppressed: false;
  files: number;
  decided: number;
  approvalRate: number | null;
  readyShare: number | null;
  score: { mean: number; median: number; q1: number; q3: number };
  bands: Record<ReadinessBand, number>;
  averageDaysToDecision: number | null;
  readyRepaidOnTimeRate: number | null;
}

export interface SuppressedGroup {
  group: string;
  suppressed: true;
}

export interface Gap {
  dimension: FairnessDimension;
  metric: 'approvalRate' | 'readyShare' | 'readyRepaidOnTimeRate';
  highest: { group: string; value: number };
  lowest: { group: string; value: number };
  points: number;
  flagged: boolean;
}

export interface FairnessReport {
  month: string;
  files: number;
  minGroup: number;
  dimensions: Record<FairnessDimension, (GroupFigures | SuppressedGroup)[]>;
  gaps: Gap[];
  flagged: number;
}

const DAY = 24 * 60 * 60 * 1000;

/** null when the denominator is too small to show a rate without picking people out. */
function rate(part: number, whole: number, min: number) {
  return whole >= min ? pct(part, whole) : null;
}

function figures(group: string, rows: FairnessRow[], min: number): GroupFigures {
  const decided = rows.filter((r) => r.decidedAt);
  const approved = decided.filter((r) => APPROVED_STATUSES.includes(r.status));
  const scores = rows.map((r) => r.score);
  const ready = rows.filter((r) => r.band === 'ready');
  const readyWithOutcome = ready.filter((r) => r.repayment);
  const days = decided.map((r) => (r.decidedAt!.getTime() - r.receivedAt.getTime()) / DAY);
  return {
    group,
    suppressed: false,
    files: rows.length,
    decided: decided.length,
    approvalRate: rate(approved.length, decided.length, min),
    readyShare: rate(ready.length, rows.length, min),
    score: { mean: round1(mean(scores)), median: round1(quantile(scores, 0.5)), q1: round1(quantile(scores, 0.25)), q3: round1(quantile(scores, 0.75)) },
    bands: { ready: ready.length, getting_there: rows.filter((r) => r.band === 'getting_there').length, needs_work: rows.filter((r) => r.band === 'needs_work').length },
    averageDaysToDecision: decided.length >= min ? round1(mean(days)) : null,
    readyRepaidOnTimeRate: rate(readyWithOutcome.filter((r) => r.repayment === 'on_time').length, readyWithOutcome.length, min),
  };
}

/**
 * Groups with fewer than `min` files are suppressed. If exactly one group would be suppressed, the next smallest is too,
 * so the hidden one can't be worked out from the total. Unknown answers are grouped as "not_given".
 */
function dimension(rows: FairnessRow[], dim: FairnessDimension, min: number): (GroupFigures | SuppressedGroup)[] {
  const groups = [...groupBy(rows, (r) => r.groups[dim] || 'not_given')].sort((a, b) => b[1].length - a[1].length);
  const hidden = new Set(groups.filter(([, members]) => members.length < min).map(([g]) => g));
  if (hidden.size === 1) {
    const shown = groups.filter(([g]) => !hidden.has(g));
    if (shown.length) hidden.add(shown[shown.length - 1][0]);
  }
  return groups.map(([g, members]) => (hidden.has(g) ? { group: g, suppressed: true as const } : figures(g, members, min)));
}

function gaps(dim: FairnessDimension, groups: (GroupFigures | SuppressedGroup)[], gapPoints: number): Gap[] {
  const shown = groups.filter((g): g is GroupFigures => !g.suppressed && g.group !== 'not_given');
  const out: Gap[] = [];
  for (const metric of ['approvalRate', 'readyShare', 'readyRepaidOnTimeRate'] as const) {
    const values = shown.filter((g) => g[metric] !== null).map((g) => ({ group: g.group, value: g[metric]! }));
    if (values.length < 2) continue;
    const highest = values.reduce((a, b) => (b.value > a.value ? b : a));
    const lowest = values.reduce((a, b) => (b.value < a.value ? b : a));
    const points = round1(highest.value - lowest.value);
    out.push({ dimension: dim, metric, highest, lowest, points, flagged: points > gapPoints });
  }
  return out;
}

export function fairnessReport(month: string, rows: FairnessRow[], opts = FAIRNESS): FairnessReport {
  const dimensions = Object.fromEntries(FAIRNESS_DIMENSIONS.map((d) => [d, dimension(rows, d, opts.minGroup)])) as FairnessReport['dimensions'];
  const allGaps = FAIRNESS_DIMENSIONS.flatMap((d) => gaps(d, dimensions[d], opts.gapPoints));
  return { month, files: rows.length, minGroup: opts.minGroup, dimensions, gaps: allGaps, flagged: allGaps.filter((g) => g.flagged).length };
}
