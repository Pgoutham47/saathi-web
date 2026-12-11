import type { AgentTaskDetail, AgentTaskKind, AgentTaskStep } from '../db/schema.js';
import { DAY_MS, type AgentSettings } from './settings.js';

/**
 * The agent's next move on one open task. Pure, so the timing can be tested with any clock.
 * - remind / follow_up: an SMS to the applicant.
 * - follow_up_officer: a note on the lender's or agency's desk (officers are never texted).
 * - escalate: an alert to a person who can help (helper, federation, admin).
 * - notify: a one-off SMS (a scheme's window opened; news about a decision).
 */
export type NextMove = 'none' | 'remind' | 'follow_up' | 'follow_up_officer' | 'escalate' | 'notify';

export interface LadderTask {
  kind: AgentTaskKind;
  step: AgentTaskStep;
  progressAt: Date;
  stepAt: Date;
  detail: AgentTaskDetail;
}

const APPLICANT_NUDGED: ReadonlySet<AgentTaskKind> = new Set(['missing_documents', 'income_proof', 'approval', 'lender_request']);

/** The step a move leads to. */
export const STEP_AFTER: Record<Exclude<NextMove, 'none'>, AgentTaskStep> = {
  remind: 'reminded',
  follow_up: 'followed_up',
  follow_up_officer: 'followed_up',
  escalate: 'escalated',
  notify: 'reminded',
};

export function nextMove(task: LadderTask, now: Date, s: AgentSettings): NextMove {
  const since = (at: Date) => (now.getTime() - at.getTime()) / DAY_MS;
  if (APPLICANT_NUDGED.has(task.kind)) {
    if (task.step === 'open') return since(task.progressAt) >= s.remindAfterDays ? 'remind' : 'none';
    if (task.step === 'reminded') return since(task.stepAt) >= s.stuckAfterDays ? 'follow_up' : 'none';
    if (task.step === 'followed_up') return since(task.stepAt) >= s.stuckAfterDays ? 'escalate' : 'none';
    return 'none';
  }
  if (task.kind === 'lender_reply') {
    if (task.step === 'open') return since(task.progressAt) >= s.stuckAfterDays ? 'follow_up_officer' : 'none';
    if (task.step === 'followed_up') return since(task.stepAt) >= s.stuckAfterDays ? 'escalate' : 'none';
    return 'none';
  }
  if (task.kind === 'scheme_window') return task.step === 'open' && task.detail.windowOpen ? 'notify' : 'none';
  if (task.kind === 'next_option') return task.step === 'open' ? 'notify' : 'none';
  return 'none';
}
