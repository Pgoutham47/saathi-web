/** How patient the agent is, and when it may text. All from the environment, with safe defaults. */
export interface AgentSettings {
  /** Days a task waits on the applicant before the first reminder. */
  remindAfterDays: number;
  /** Days without a reply before the next step: follow-up, then an alert to a person who can help. */
  stuckAfterDays: number;
  /** No texts from this hour to `quietEndHour` (India time). */
  quietStartHour: number;
  quietEndHour: number;
  /** Most texts one person gets in a day. */
  dailyCap: number;
  /** AGENT_JOBS=off stops the scheduled runs (the admin "run now" still works). Never scheduled inside a test run. */
  jobsEnabled: boolean;
}

const num = (value: string | undefined, fallback: number, min: number, max: number) => {
  const n = value === undefined || value === '' ? NaN : Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
};

export function agentSettings(env: NodeJS.ProcessEnv = process.env): AgentSettings {
  return {
    remindAfterDays: num(env.AGENT_REMIND_AFTER_DAYS, 1, 0, 60),
    stuckAfterDays: num(env.AGENT_STUCK_AFTER_DAYS, 3, 0, 60),
    quietStartHour: num(env.SMS_QUIET_START_HOUR, 21, 0, 24),
    quietEndHour: num(env.SMS_QUIET_END_HOUR, 8, 0, 24),
    dailyCap: num(env.SMS_DAILY_CAP, 2, 0, 20),
    jobsEnabled: env.AGENT_JOBS !== 'off' && !env.VITEST,
  };
}

export const DAY_MS = 24 * 60 * 60 * 1000;
