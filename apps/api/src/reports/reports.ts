import { compareWithBank } from '../interview/loan-cost.js';
import { mean, quantile, round1 } from '../fairness/stats.js';

/**
 * The admin reports, as plain functions over rows (reports.repository.ts loads them): files started and finished, where
 * people stop (interview → results → documents → review → sent → decision), the saving per file from the moneylender
 * comparison (Phase 1), and the rounds and days per file (Phase 4). Each comes for everyone and per kind of applicant:
 * a person or a group (Phase 6), on their own or with a helper.
 */

export const FUNNEL_STEPS = ['interview', 'results', 'documents', 'review', 'sent', 'decision'] as const;
export type FunnelStep = (typeof FUNNEL_STEPS)[number];

export const SEGMENTS = ['person_self', 'person_helper', 'group_self', 'group_helper'] as const;
export type Segment = (typeof SEGMENTS)[number];

export interface ReportApplication {
  id: string;
  createdAt: Date;
  stage: 'interview' | 'results' | 'chosen';
  /** The applicant approved a file (reached the review step and said yes). */
  approved: boolean;
  segment: Segment;
  file: ReportFile | null;
  /** Phase 8 (pilot): the applicant's district (fact key), and their last step in Saathi (history log). */
  district?: string | null;
  lastActiveAt?: Date;
  closed?: boolean;
}

export interface ReportFile {
  /** Phase 8 (pilot): which file, where it went and how (for the partner's CSV). */
  id?: string;
  organisationId?: string | null;
  path?: string;
  schemeId?: string | null;
  roundDays?: number[];
  receivedAt: Date;
  decidedAt: Date | null;
  status: string;
  rounds: number;
  daysToDecision: number | null;
  /** Current loans in the approved file (for the saving). */
  loans: { amount: number; rateBasisPoints: number; ratePeriod: 'month' | 'year' }[];
}

/** A YYYY-MM month, or null for all time. */
export type Period = string | null;

export const inPeriod = (d: Date | null | undefined, period: Period) => !!d && (period === null || d.toISOString().slice(0, 7) === period);

/** The furthest step an application reached. */
export function reached(app: ReportApplication): FunnelStep {
  if (app.file?.decidedAt) return 'decision';
  if (app.file) return 'sent';
  if (app.approved) return 'review';
  if (app.stage === 'chosen') return 'documents';
  if (app.stage === 'results') return 'results';
  return 'interview';
}

/** Yearly interest the applicant could save if each current loan cost a bank's example rate (Phase 1 comparison). */
export const yearlySaving = (loans: ReportFile['loans']) => loans.reduce((s, l) => s + compareWithBank(l).saving, 0);

export function funnel(apps: ReportApplication[]) {
  const at = apps.map(reached);
  return FUNNEL_STEPS.map((step, i) => {
    const count = at.filter((s) => FUNNEL_STEPS.indexOf(s) >= i).length;
    const stoppedHere = at.filter((s) => s === step).length;
    return { step, reached: count, stoppedHere: step === 'decision' ? 0 : stoppedHere };
  });
}

function savings(files: ReportFile[]) {
  const each = files.map((f) => yearlySaving(f.loans));
  const withSaving = each.filter((s) => s > 0);
  return {
    files: files.length,
    filesWithSaving: withSaving.length,
    totalYearly: each.reduce((a, b) => a + b, 0),
    averagePerFile: files.length ? Math.round(mean(each)) : null,
    medianWhereSaving: withSaving.length ? Math.round(quantile(withSaving, 0.5)) : null,
  };
}

export function followingTheMoney(files: ReportFile[]) {
  const decided = files.filter((f) => f.daysToDecision !== null);
  return {
    files: files.length,
    decided: decided.length,
    averageRounds: files.length ? round1(mean(files.map((f) => f.rounds))) : null,
    filesWithNoRounds: files.filter((f) => f.rounds === 0).length,
    averageDaysToDecision: decided.length ? round1(mean(decided.map((f) => f.daysToDecision!))) : null,
    medianDaysToDecision: decided.length ? round1(quantile(decided.map((f) => f.daysToDecision!), 0.5)) : null,
  };
}

function section(apps: ReportApplication[], period: Period) {
  const started = apps.filter((a) => inPeriod(a.createdAt, period));
  const files = apps.flatMap((a) => (a.file ? [a.file] : []));
  const received = files.filter((f) => inPeriod(f.receivedAt, period));
  const decided = files.filter((f) => inPeriod(f.decidedAt, period));
  return {
    started: started.length,
    sent: received.length,
    finished: decided.length,
    approved: decided.filter((f) => ['approved', 'offer_pending', 'offer_accepted', 'offer_declined', 'loan_given', 'subsidy_approved', 'subsidy_released'].includes(f.status)).length,
    rejected: decided.filter((f) => f.status === 'rejected').length,
    /** Applications started in the period, by the furthest step reached. "Stopped here" includes ones still working. */
    funnel: funnel(started),
    savings: savings(received),
    followingTheMoney: followingTheMoney(received),
  };
}

export function overviewReport(apps: ReportApplication[], period: Period) {
  return {
    period: period ?? 'all',
    all: section(apps, period),
    segments: Object.fromEntries(SEGMENTS.map((s) => [s, section(apps.filter((a) => a.segment === s), period)])) as Record<Segment, ReturnType<typeof section>>,
  };
}

export type OverviewReport = ReturnType<typeof overviewReport>;
