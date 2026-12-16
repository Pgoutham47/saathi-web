import type { Language, TeamAgent } from '../db/schema.js';

/** Words for both readers: English for the bank's file, and the applicant's own language for them (the same when it's English). */
export interface Said {
  en: string;
  local: string;
}

export type Strength = 'strong' | 'medium' | 'weak';

/**
 * The income detective's story of how the business earns, for the bank. Every point names its evidence: transaction ids
 * (t12), photo ids (p1), answers (a1) or "summary" (the rule-based income summary).
 */
export interface IncomeStory {
  agent: 'income_detective';
  /** The owner's language, which `local` is written in. Reports from before this was kept are taken as English. */
  language?: Language;
  summary: Said;
  points: { claim: Said; evidence: string[]; strength: Strength }[];
  /** What a bank would question, said plainly, so the owner can fix or explain it before the bank sees it. */
  concerns: { text: Said; evidence: string[] }[];
  /** What each cited id is, kept with the report so the screen can show it. Amounts in rupees. */
  cited: Record<string, Cited>;
}

export type Cited =
  | { kind: 'txn'; date: string; amount: number; direction: 'in' | 'out'; party: string | null; account: string; counted: boolean }
  | { kind: 'photo'; photoKind: string; documentId: string }
  | { kind: 'answer'; question: Said; answer: string }
  | { kind: 'summary' };

/**
 * What the other agents store in team_reports.report. Each agent defines its own report type in its own folder
 * (team/<agent>/) with `agent` set to its id, and casts to it when reading its row. No migration is needed for a new agent.
 */
export interface OtherAgentReport {
  agent: Exclude<TeamAgent, 'income_detective'>;
  [key: string]: unknown;
}

export type TeamReport = IncomeStory | OtherAgentReport;

/** A question an agent asked the helper or owner. */
export interface TeamQuestion {
  /** a1, a2…: also the evidence id of its answer. */
  id: string;
  question: Said;
  /** The evidence it is about (t12, p1). */
  about: string[];
  answer: string | null;
  answeredAt: string | null;
}
