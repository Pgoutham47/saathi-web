/**
 * Everything the agent may do on its own. Nothing else: no sending or sharing the application file, no approving it,
 * no changing answers or eligibility, no recording a lender's decision, no message to anyone but the applicant.
 * Those stay with the applicant (approve, send), the rules engine (eligibility) and officers (decisions).
 */
export const AGENT_ACTIONS = [
  /** Keep its to-do list. */
  'todo.open',
  'todo.update',
  'todo.step',
  'todo.close',
  /** Text the applicant, from a fixed template, on their own phone. */
  'sms.applicant',
  /** Ask a person who can help (helper, federation, admin) or the officer's desk to step in. */
  'alert.staff',
] as const;
export type AgentAction = (typeof AGENT_ACTIONS)[number];

const ALLOWED: ReadonlySet<string> = new Set(AGENT_ACTIONS);

export const isAllowedAction = (action: unknown): action is AgentAction => typeof action === 'string' && ALLOWED.has(action);

export const ALERT_AUDIENCES = ['helper', 'lender', 'agency'] as const;

/** The agent tried something outside its rules. It is refused and recorded in the history log. */
export class AgentActionRefused extends Error {
  constructor(
    readonly action: string,
    readonly why: string,
  ) {
    super(`Agent action refused: ${action} (${why})`);
    this.name = 'AgentActionRefused';
  }
}
