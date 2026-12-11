import type { FileIncome } from '../application-file/income.js';
import type { FactKey } from '../profile/facts.js';
import { guardInputs } from './proxy-guard.js';

/**
 * Everything the score is allowed to see. The scoring function takes only this object, and `guardInputs` checks it at
 * run time, so a protected attribute (or a field that stands in for one) cannot reach the score by accident.
 */
export interface ScoreInputs {
  incomeTrust: 'high' | 'medium' | 'low' | 'not_usable' | null;
  /** Rupees a month (steady months). */
  monthlyIncome: number | null;
  weakestMonthIncome: number | null;
  safeInstalment: number | null;
  amountAsked: number | null;
  businessStage: 'running' | 'new' | null;
  businessAgeYears: number | null;
  /** Current loans: amount and interest only. Who lent it is never copied in. */
  loans: ScoreLoan[];
  /** Needed documents (caste and rural certificates left out) and how many are done. */
  documents: { needed: number; done: number };
  /** Earlier repayment checkpoints through Saathi, recorded before this file was sent. */
  repayments: { onTime: number; late: number };
}

export interface ScoreLoan {
  amount: number;
  rateBasisPoints: number;
  ratePeriod: 'month' | 'year';
}

/** The only interview answers the score reads. Everything else (gender, caste, district, kind of work…) is never read. */
export const SCORE_FACTS = ['business_stage', 'business_age_years', 'loan_amount'] as const satisfies readonly FactKey[];

/**
 * Checklist lines left out of "documents ready" (ids from documents/checklist.ts): whether they are asked for depends on
 * caste, region or schooling, not on the business.
 */
export const DOCUMENT_REQUIREMENTS_LEFT_OUT: readonly string[] = ['caste', 'rural', 'education'];

/** Where the score's inputs come from: the approved file (sent) or the applicant's current answers (not sent yet). */
export interface ScoreSource {
  facts: Partial<Record<string, unknown>>;
  loans: { amount: number; rateBasisPoints: number; ratePeriod: 'month' | 'year' }[];
  income: Pick<FileIncome, 'trust' | 'monthlyIncome' | 'weakestMonth' | 'safeInstalment'> | null;
  documents: { needed: number; done: number };
  repayments: { onTime: number; late: number };
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Builds the score's inputs, reading only the allowed fields, then checks them with the proxy guard. */
export function inputsFrom(source: ScoreSource): ScoreInputs {
  const facts = Object.fromEntries(SCORE_FACTS.map((k) => [k, source.facts[k]])) as Record<(typeof SCORE_FACTS)[number], unknown>;
  const stage = facts.business_stage === 'running' || facts.business_stage === 'new' ? facts.business_stage : null;
  const inputs: ScoreInputs = {
    incomeTrust: source.income?.trust ?? null,
    monthlyIncome: num(source.income?.monthlyIncome),
    weakestMonthIncome: num(source.income?.weakestMonth?.income),
    safeInstalment: num(source.income?.safeInstalment),
    amountAsked: num(facts.loan_amount),
    businessStage: stage,
    businessAgeYears: stage === 'running' ? num(facts.business_age_years) : null,
    loans: source.loans.map((l) => ({ amount: l.amount, rateBasisPoints: l.rateBasisPoints, ratePeriod: l.ratePeriod })),
    documents: { needed: source.documents.needed, done: Math.min(source.documents.done, source.documents.needed) },
    repayments: { onTime: source.repayments.onTime, late: source.repayments.late },
  };
  guardInputs(inputs);
  return inputs;
}
