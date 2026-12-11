import { FUNNEL_STEPS, followingTheMoney, inPeriod, reached, type FunnelStep, type Period, type ReportApplication } from './reports.js';

/**
 * The pilot numbers (Phase 8) for one district and one partner lender: files started and completed, where people drop
 * out, and "Following the money" (rounds and days per file). Counts, dates and ids only: nothing here names a person.
 *
 * - The funnel counts applicants in the district (before sending there is no lender yet).
 * - Files, rounds and days count only the files that reached the partner's branch (and the district, when both are set).
 * - A "drop-out" is an application that stopped before sending and has had no step for `idleDays` days (or was closed);
 *   the rest of the ones that stopped are "still working".
 */
export interface PilotScope {
  district: string | null;
  organisationId: string | null;
}

export const PILOT_IDLE_DAYS = 14;
const DAY = 24 * 60 * 60 * 1000;
const DECIDED = ['approved', 'offer_pending', 'offer_accepted', 'offer_declined', 'loan_given', 'subsidy_approved', 'subsidy_released', 'rejected'];
const APPROVED = ['approved', 'offer_pending', 'offer_accepted', 'offer_declined', 'loan_given', 'subsidy_approved', 'subsidy_released'];

export function pilotReport(apps: ReportApplication[], scope: PilotScope, period: Period, now = new Date(), idleDays = PILOT_IDLE_DAYS) {
  const inDistrict = apps.filter((a) => !scope.district || a.district === scope.district);
  const started = inDistrict.filter((a) => inPeriod(a.createdAt, period));
  const atPartner = inDistrict.filter((a) => a.file && (!scope.organisationId || a.file.organisationId === scope.organisationId));
  const received = atPartner.filter((a) => inPeriod(a.file!.receivedAt, period));
  const decided = atPartner.filter((a) => inPeriod(a.file!.decidedAt, period));

  const dropped = (a: ReportApplication) => a.closed || !a.lastActiveAt || now.getTime() - a.lastActiveAt.getTime() > idleDays * DAY;
  const dropOuts = FUNNEL_STEPS.filter((s) => s !== 'sent' && s !== 'decision').map((step) => {
    const here = started.filter((a) => reached(a) === step);
    return { step, stoppedHere: here.length, droppedOut: here.filter(dropped).length, stillWorking: here.filter((a) => !dropped(a)).length };
  });

  return {
    scope: { ...scope, period: period ?? 'all', idleDays },
    started: started.length,
    sent: received.length,
    /** Completed: a decision was recorded (approved, loan given, subsidy, or rejected). */
    completed: decided.filter((a) => DECIDED.includes(a.file!.status)).length,
    approved: decided.filter((a) => APPROVED.includes(a.file!.status)).length,
    rejected: decided.filter((a) => a.file!.status === 'rejected').length,
    funnel: FUNNEL_STEPS.map((step, i) => ({ step, reached: started.filter((a) => FUNNEL_STEPS.indexOf(reached(a)) >= i).length })),
    dropOuts,
    followingTheMoney: followingTheMoney(received.map((a) => a.file!)),
    files: received.map((a) => fileRow(a)),
  };
}

export type PilotReport = ReturnType<typeof pilotReport>;

function fileRow(a: ReportApplication) {
  const f = a.file!;
  return {
    fileId: f.id ?? '',
    district: a.district ?? '',
    path: f.path ?? '',
    schemeId: f.schemeId ?? '',
    applicant: a.segment,
    status: f.status,
    receivedOn: f.receivedAt.toISOString().slice(0, 10),
    decidedOn: f.decidedAt ? f.decidedAt.toISOString().slice(0, 10) : '',
    rounds: f.rounds,
    roundDays: (f.roundDays ?? []).join(' '),
    daysToDecision: f.daysToDecision ?? '',
  };
}

/** One CSV cell: quoted when needed, and never read as a formula by a spreadsheet (=, +, -, @ at the start). */
export function csvCell(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export const toCsv = (rows: (string | number | null | undefined)[][]) => rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';

/** The partner's CSV, one row per file. */
export function filesCsv(report: PilotReport) {
  const head = ['file_id', 'district', 'path', 'scheme', 'applicant', 'status', 'received_on', 'decided_on', 'rounds', 'round_days', 'days_to_decision'];
  return toCsv([head, ...report.files.map((f) => [f.fileId, f.district, f.path, f.schemeId, f.applicant, f.status, f.receivedOn, f.decidedOn, f.rounds, f.roundDays, f.daysToDecision])]);
}

/** The summary as a two-column CSV: measure, value. */
export function summaryCsv(report: PilotReport, labels: { district: string; organisation: string }) {
  const m = report.followingTheMoney;
  const rows: (string | number | null)[][] = [
    ['measure', 'value'],
    ['district', labels.district],
    ['lender', labels.organisation],
    ['period', report.scope.period],
    ['applications started', report.started],
    ['files sent to the lender', report.sent],
    ['files completed (decision recorded)', report.completed],
    ['approved', report.approved],
    ['rejected', report.rejected],
    ...report.funnel.map((f) => [`reached: ${stepName(f.step)}`, f.reached]),
    ...report.dropOuts.flatMap((d) => [
      [`dropped out at: ${stepName(d.step)} (no step for ${report.scope.idleDays}+ days)`, d.droppedOut],
      [`still working at: ${stepName(d.step)}`, d.stillWorking],
    ]),
    ['average rounds per file', m.averageRounds],
    ['files with no rounds', m.filesWithNoRounds],
    ['files decided', m.decided],
    ['average days to decision', m.averageDaysToDecision],
    ['median days to decision', m.medianDaysToDecision],
  ];
  return toCsv(rows);
}

const STEP_NAMES: Record<FunnelStep, string> = { interview: 'questions', results: 'scheme results', documents: 'documents', review: 'review and yes', sent: 'sent', decision: 'decision' };
const stepName = (s: FunnelStep) => STEP_NAMES[s];
