import type { AgentTaskDetail, AgentTaskKind, LendingFileStatus } from '../db/schema.js';

/** Where an application stands, read fresh on every run (see state.ts). Ids and codes only. */
export interface ApplicationSnapshot {
  /** The application file before it is sent (Phase 3). Null until a scheme or the bank loan is chosen. */
  file: { missing: string[]; incomeRequired: boolean; incomeAdded: boolean; sent: boolean } | null;
  /** The chosen scheme's application window. Null for the bank loan or a scheme without dates. */
  window: { schemeId: string; opens?: string; state: 'open' | 'closed' | 'paused' | 'check' } | null;
  /** The sent file at the lender or agency (Phase 4). */
  lending: {
    fileId: string;
    status: LendingFileStatus;
    desk: 'lender' | 'agency';
    openRequestIds: string[];
    /** When its last step happened (the officer opening it does not count as a step). */
    lastStepAt: Date;
    rejection: { path: 'scheme' | 'bank_loan'; schemeId: string | null; reason: string | null } | null;
  } | null;
  /** For a rejected file: the next option the rules engine suggests (next-option.ts). */
  suggestion?: AgentTaskDetail['suggestion'];
}

export interface DesiredTask {
  kind: AgentTaskKind;
  key: string;
  waitingOn: 'applicant' | 'lender' | 'agency';
  detail: AgentTaskDetail;
  /** When the waiting started, if earlier than now (the file's last step). */
  since?: Date;
}

/** One-off tasks: done once, never opened again for the same key. */
export const ONE_SHOT: ReadonlySet<AgentTaskKind> = new Set(['scheme_window', 'next_option']);

/** With the officer: waiting for a first look, a decision, or the loan or subsidy to be recorded. */
const OFFICER_WAITING: ReadonlySet<LendingFileStatus> = new Set(['unrouted', 'received', 'reply_received', 'approved', 'offer_accepted', 'subsidy_approved']);

/**
 * What this application is waiting for, as to-do items. Pure: the runner compares it with the open tasks, opens the
 * new ones and closes the ones no longer needed.
 */
export function plan(s: ApplicationSnapshot): DesiredTask[] {
  const out: DesiredTask[] = [];
  const l = s.lending;
  if (l) {
    if (l.status === 'waiting_on_applicant') {
      out.push({ kind: 'lender_request', key: `lender_request:${l.fileId}`, waitingOn: 'applicant', detail: { fileId: l.fileId, requestIds: [...l.openRequestIds].sort() } });
    } else if (OFFICER_WAITING.has(l.status)) {
      out.push({ kind: 'lender_reply', key: `lender_reply:${l.fileId}:${l.status}`, waitingOn: l.desk, detail: { fileId: l.fileId }, since: l.lastStepAt });
    } else if (l.status === 'rejected' && l.rejection) {
      out.push({
        kind: 'next_option',
        key: `next_option:${l.fileId}`,
        waitingOn: 'applicant',
        detail: { fileId: l.fileId, rejectedSchemeId: l.rejection.schemeId, reason: l.rejection.reason, suggestion: s.suggestion ?? null },
      });
    }
    return out;
  }
  const f = s.file;
  if (!f || f.sent) return out;
  if (f.missing.length) out.push({ kind: 'missing_documents', key: 'missing_documents', waitingOn: 'applicant', detail: { missing: [...f.missing].sort() } });
  if (f.incomeRequired && !f.incomeAdded) out.push({ kind: 'income_proof', key: 'income_proof', waitingOn: 'applicant', detail: {} });
  if (!out.length) out.push({ kind: 'approval', key: 'approval', waitingOn: 'applicant', detail: {} });
  const w = s.window;
  if (w?.opens && (w.state === 'closed' || w.state === 'open')) {
    out.push({ kind: 'scheme_window', key: `scheme_window:${w.schemeId}:${w.opens}`, waitingOn: 'applicant', detail: { schemeId: w.schemeId, opens: w.opens, windowOpen: w.state === 'open' } });
  }
  return out;
}

/** Did the applicant or officer move it forward since the task was last looked at? Then the follow-ups start again. */
export function progressed(kind: AgentTaskKind, before: AgentTaskDetail, after: AgentTaskDetail): boolean {
  if (kind === 'missing_documents') return (after.missing?.length ?? 0) < (before.missing?.length ?? 0);
  if (kind === 'lender_request') return (after.requestIds?.length ?? 0) < (before.requestIds?.length ?? 0);
  return false;
}
