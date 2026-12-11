import type { IncomeSummary } from '../income/analysis/summary.js';

/**
 * The part of the income summary (from the income proof step) that goes into the application file.
 * Only the figures a lender reads; per-document checks stay with the income step.
 */
export interface FileIncome {
  status: 'photos_only' | 'ready';
  trust: IncomeSummary['trust'];
  monthlyIncome: number | null;
  weakestMonth: { month: string; income: number } | null;
  monthlyExpenses?: number | null;
  safeInstalment: number | null;
  safeLoanAmount: number | null;
}

/** null until the applicant has added some proof of income. */
export function fileIncome(summary: IncomeSummary | null): FileIncome | null {
  if (!summary || summary.status === 'none') return null;
  return {
    status: summary.status,
    trust: summary.trust,
    monthlyIncome: summary.monthlyIncome,
    weakestMonth: summary.weakestMonth,
    ...(summary.monthlyExpenses != null ? { monthlyExpenses: summary.monthlyExpenses } : {}),
    safeInstalment: summary.safeInstalment,
    safeLoanAmount: summary.safeLoanAmount,
  };
}
