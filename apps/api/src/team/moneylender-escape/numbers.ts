import { createHash } from 'node:crypto';
import type { LENDER_TYPES } from '../../db/schema.js';
import { SAFE } from '../../income/analysis/summary.js';
import { BANK_EXAMPLE_PERCENT, yearlyCost, yearlyRate, type LoanCostInput } from '../../interview/loan-cost.js';
import type { TeamQuestion } from '../types.js';

export type LenderType = (typeof LENDER_TYPES)[number];

/**
 * The moneylender escape agent's numbers. Fixed code, no model: Claude only explains them.
 * Simple interest on what is owed, as moneylenders charge (see loan-cost.ts). The new loan uses the same example terms
 * as the income summary (12% a year, 36 months): an example, never the rate the bank will give.
 */

export interface EscapeLoanInput extends LoanCostInput {
  id: string;
  lenderType: LenderType;
}

export interface EscapeInputs {
  loans: EscapeLoanInput[];
  /** Rupees the owner asked for (fact loan_amount). */
  loanAmount: number | null;
  /** fact loan_purpose: start, machines, stock, expand, vehicle, repay_costly_loan. */
  loanPurpose: string | null;
  /** What the owner chose on the results screen, if anything yet. */
  path: 'scheme' | 'bank_loan' | null;
  schemeId: string | null;
  /** From the income summary. Already takes off what today's loans cost a month. */
  safeInstalment: number | null;
  weakestMonth: { month: string; income: number } | null;
}

export interface EscapeLoanLine {
  /** l1, l2…: how the plan refers to this loan. */
  ref: string;
  loanId: string;
  lenderType: LenderType;
  amount: number;
  ratePercent: number;
  /** Interest for a year now, in rupees. */
  yearlyCostNow: number;
  /** The same money at the new loan's example rate. */
  yearlyCostNew: number;
  savingPerYear: number;
  savingPerMonth: number;
  /** Costs more than the new loan would. Only these are worth escaping. */
  costly: boolean;
}

export interface EscapeNumbers {
  newRatePercent: number;
  newMonths: number;
  loans: EscapeLoanLine[];
  /** Over the costly loans only. */
  costly: { amount: number; yearlyCostNow: number; yearlyCostNew: number; savingPerYear: number; savingPerMonth: number };
  /** The loan asked for, at the example terms. Null when no amount was given. */
  newLoan: { amount: number; instalment: number } | null;
  safeInstalment: number | null;
  /**
   * yes: the safe instalment covers the new loan's instalment · no: it doesn't · unknown: no income summary yet, or no
   * amount asked for.
   */
  carry: 'yes' | 'no' | 'unknown';
  /** What the safe instalment leaves each month after the new loan's instalment. Null unless carry is yes. */
  spare: number | null;
  /**
   * Months to pay off the costly loans if the spare money goes to them each month. An upper bound: the interest falls as
   * the debt falls. Null when there is no spare money or it would take more than MAX_MONTHS.
   */
  monthsToClear: number | null;
  /** The owner said the money is to repay a costly loan: a scheme or business loan can't be used for that. */
  purposeIsRepay: boolean;
}

/** Longer than this is no plan: shown as "can't say". */
export const MAX_MONTHS = 60;

/** Instalment on a loan (reducing balance), rounded up to the rupee. */
export function instalment(amount: number, ratePercent: number, months: number) {
  const r = ratePercent / 100 / 12;
  if (r === 0) return Math.ceil(amount / months);
  return Math.ceil((amount * r) / (1 - (1 + r) ** -months));
}

export function escapeNumbers(input: EscapeInputs): EscapeNumbers {
  const newRatePercent = BANK_EXAMPLE_PERCENT;
  const newMonths = SAFE.months;
  const loans = input.loans.map((loan, i): EscapeLoanLine => {
    const ratePercent = Math.round(yearlyRate(loan) * 100) / 100;
    const yearlyCostNow = yearlyCost(loan);
    const yearlyCostNew = Math.round((loan.amount * newRatePercent) / 100);
    const costly = ratePercent > newRatePercent;
    const savingPerYear = costly ? Math.max(0, yearlyCostNow - yearlyCostNew) : 0;
    return {
      ref: `l${i + 1}`,
      loanId: loan.id,
      lenderType: loan.lenderType,
      amount: loan.amount,
      ratePercent,
      yearlyCostNow,
      yearlyCostNew,
      savingPerYear,
      savingPerMonth: Math.round(savingPerYear / 12),
      costly,
    };
  });
  const costlyLines = loans.filter((l) => l.costly);
  const sum = (key: 'amount' | 'yearlyCostNow' | 'yearlyCostNew' | 'savingPerYear') => costlyLines.reduce((s, l) => s + l[key], 0);
  const savingPerYear = sum('savingPerYear');
  const costly = { amount: sum('amount'), yearlyCostNow: sum('yearlyCostNow'), yearlyCostNew: sum('yearlyCostNew'), savingPerYear, savingPerMonth: Math.round(savingPerYear / 12) };

  const newLoan = input.loanAmount && input.loanAmount > 0 ? { amount: input.loanAmount, instalment: instalment(input.loanAmount, newRatePercent, newMonths) } : null;
  const safe = input.safeInstalment;
  const carry = safe === null || !newLoan ? 'unknown' : safe >= newLoan.instalment ? 'yes' : 'no';
  const spare = carry === 'yes' ? safe! - newLoan!.instalment : null;
  const months = spare && spare > 0 && costly.amount > 0 ? Math.ceil(costly.amount / spare) : null;

  return {
    newRatePercent,
    newMonths,
    loans,
    costly,
    newLoan,
    safeInstalment: safe,
    carry,
    spare,
    monthsToClear: months !== null && months <= MAX_MONTHS ? months : null,
    purposeIsRepay: input.loanPurpose === 'repay_costly_loan',
  };
}

/** Whether there is anything to plan: at least one loan that costs more than the new loan would. */
export const hasCostlyLoan = (n: EscapeNumbers) => n.loans.some((l) => l.costly);

/**
 * What a plan is worked out from. A different digest means a run is due. Unanswered questions don't count (a new run
 * would ask them again); answers do.
 */
export function escapeDigest(input: EscapeInputs, questions: TeamQuestion[]): string {
  const loans = [...input.loans].sort((a, b) => a.id.localeCompare(b.id)).map((l) => [l.id, l.lenderType, l.amount, l.rateBasisPoints, l.ratePeriod]);
  const answers = questions.filter((q) => q.answer !== null).map((q) => [q.id, q.answer]);
  const parts = [loans, input.loanAmount, input.loanPurpose, input.path, input.schemeId, input.safeInstalment, input.weakestMonth, answers];
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}
