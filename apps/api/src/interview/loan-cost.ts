/**
 * What a loan really costs in a year, in rupees, and what the same amount would cost from a bank.
 * Simple interest on the amount owed, which is how moneylenders usually charge ("3 rupees per hundred per month").
 */

export interface LoanCostInput {
  amount: number;
  rateBasisPoints: number;
  ratePeriod: 'month' | 'year';
}

/** Yearly interest as a percentage. */
export const yearlyRate = (loan: LoanCostInput) => (loan.rateBasisPoints / 100) * (loan.ratePeriod === 'month' ? 12 : 1);

/** Interest for one year, in rupees. */
export const yearlyCost = (loan: LoanCostInput) => Math.round((loan.amount * yearlyRate(loan)) / 100);

/**
 * The bank rate used in "the same amount from a bank at 12% a year would cost…".
 * MUDRA rates are deregulated and banks publish no fixed figure (MUDRA FAQ Q32), so this is shown
 * as an example rate, never as the rate the applicant will get.
 */
export const BANK_EXAMPLE_PERCENT = 12;

export function compareWithBank(loan: LoanCostInput) {
  const cost = yearlyCost(loan);
  const bankExampleCost = Math.round((loan.amount * BANK_EXAMPLE_PERCENT) / 100);
  return {
    yearlyRatePercent: yearlyRate(loan),
    yearlyCost: cost,
    bankExamplePercent: BANK_EXAMPLE_PERCENT,
    bankExampleCost,
    saving: Math.max(0, cost - bankExampleCost),
  };
}
