import type { Language } from '../../db/schema.js';
import type { Text } from '../../profile/facts.js';
import type { OtherAgentReport, Said } from '../types.js';

/** A practice verdict, never a bank's decision. */
export const VERDICTS = ['ready', 'needs_work', 'likely_rejected'] as const;
export type Verdict = (typeof VERDICTS)[number];

/** would_reject: a branch would turn it down or not start on it · would_ask: another visit · minor: worth tidying. */
export const SEVERITIES = ['would_reject', 'would_ask', 'minor'] as const;
export type Severity = (typeof SEVERITIES)[number];

/**
 * Where the owner fixes it. answers: the interview (amount, purpose, loans, business) · choose: the scheme or loan ·
 * income: the proof of income (and the income detective's questions) · documents · udyam · group: the group's records ·
 * branch: nothing to change in Saathi; bring it or explain it at the branch.
 */
export const FIX_SCREENS = ['answers', 'choose', 'income', 'documents', 'udyam', 'group', 'branch'] as const;
export type FixScreen = (typeof FIX_SCREENS)[number];

/** The review as the manager hands it in. */
export interface BankManagerReview {
  agent: 'bank_manager';
  verdict: Verdict;
  summary: Said;
  objections: { severity: Severity; about: string[]; why: Said; fix: Said; screen: FixScreen }[];
  strengths: { text: Said; about: string[] }[];
  /** What the branch is likely to ask, with a tip for answering, so the owner can practise. */
  questions: { question: Said; tip: Said }[];
}

/**
 * The mock bank manager's practice review of the application file, before the owner approves it. It only advises:
 * it never changes the file, a number, eligibility or a document, and never blocks approving or sending.
 * Each objection and strength cites the file's own sections and fields ("loan", "loan.1").
 */
export interface BankManagerReport extends OtherAgentReport, Omit<BankManagerReview, 'agent'> {
  agent: 'bank_manager';
  /** The owner's language, which `local` is written in. */
  language: Language;
  /** What each cited ref is: the section's title and the field's label, as the file shows them. */
  cited: Record<string, CitedField>;
}

export interface CitedField {
  section: Text;
  field: Text | null;
}
