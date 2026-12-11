import type { AgentTaskKind, AgentTaskStep } from '../db/schema.js';
import { nextMove, type LadderTask } from './ladder.js';
import { agentSettings } from './settings.js';

const settings = { ...agentSettings({}), remindAfterDays: 1, stuckAfterDays: 3 };
const start = new Date('2026-12-07T06:00:00Z');
const days = (n: number) => new Date(start.getTime() + n * 24 * 60 * 60 * 1000);
const task = (kind: AgentTaskKind, step: AgentTaskStep, stepAt = start, detail = {}): LadderTask => ({ kind, step, progressAt: start, stepAt, detail });

describe('When the agent takes the next step', () => {
  it('applicant: reminder after 1 day, follow-up 3 days later, then a helper alert 3 days after that', () => {
    expect(nextMove(task('missing_documents', 'open'), days(0.9), settings)).toBe('none');
    expect(nextMove(task('missing_documents', 'open'), days(1), settings)).toBe('remind');
    expect(nextMove(task('missing_documents', 'reminded', days(1)), days(3.9), settings)).toBe('none');
    expect(nextMove(task('missing_documents', 'reminded', days(1)), days(4), settings)).toBe('follow_up');
    expect(nextMove(task('missing_documents', 'followed_up', days(4)), days(7), settings)).toBe('escalate');
    expect(nextMove(task('missing_documents', 'escalated', days(7)), days(30), settings)).toBe('none');
    for (const kind of ['income_proof', 'approval', 'lender_request'] as const) expect(nextMove(task(kind, 'open'), days(1), settings)).toBe('remind');
  });

  it('officer: a note on their desk after 3 quiet days, then a helper alert', () => {
    expect(nextMove(task('lender_reply', 'open'), days(2.9), settings)).toBe('none');
    expect(nextMove(task('lender_reply', 'open'), days(3), settings)).toBe('follow_up_officer');
    expect(nextMove(task('lender_reply', 'followed_up', days(3)), days(6), settings)).toBe('escalate');
  });

  it('one-off texts: a window when it opens, news after a decision', () => {
    expect(nextMove(task('scheme_window', 'open', start, { windowOpen: false }), days(100), settings)).toBe('none');
    expect(nextMove(task('scheme_window', 'open', start, { windowOpen: true }), start, settings)).toBe('notify');
    expect(nextMove(task('next_option', 'open'), start, settings)).toBe('notify');
    expect(nextMove(task('next_option', 'reminded'), days(100), settings)).toBe('none');
  });

  it('reads its patience from the environment, with safe defaults', () => {
    expect(agentSettings({})).toMatchObject({ remindAfterDays: 1, stuckAfterDays: 3, quietStartHour: 21, quietEndHour: 8, dailyCap: 2, jobsEnabled: true });
    expect(agentSettings({ AGENT_STUCK_AFTER_DAYS: '5', SMS_DAILY_CAP: '1', AGENT_JOBS: 'off' })).toMatchObject({ stuckAfterDays: 5, dailyCap: 1, jobsEnabled: false });
    expect(agentSettings({ AGENT_STUCK_AFTER_DAYS: 'soon', SMS_DAILY_CAP: '-3' })).toMatchObject({ stuckAfterDays: 3, dailyCap: 2 });
  });
});
