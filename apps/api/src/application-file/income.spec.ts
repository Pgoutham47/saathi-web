import { describe, expect, it } from 'vitest';
import type { IncomeSummary } from '../income/analysis/summary.js';
import { fileIncome } from './income.js';

const summary = (over: Partial<IncomeSummary>): IncomeSummary => ({
  status: 'ready',
  trust: 'medium',
  source: 'bank_statement',
  monthlyIncome: 20_000,
  weakestMonth: { month: '2026-09', income: 15_000 },
  moneyOut: 12_000,
  monthlyExpenses: 12_000,
  months: [],
  payers: 9,
  removed: [],
  safeInstalment: 5_000,
  safeLoanAmount: 75_000,
  assumptions: { instalmentSharePercent: 25, ratePercent: 12, months: 18, existingLoanMonthlyCost: 0 },
  reasons: [],
  checks: { 'doc-1': [] },
  ...over,
});

describe('fileIncome', () => {
  it('is empty until some proof of income is added', () => {
    expect(fileIncome(null)).toBeNull();
    expect(fileIncome(summary({ status: 'none', trust: null }))).toBeNull();
  });

  it('keeps only the figures a lender reads', () => {
    expect(fileIncome(summary({}))).toEqual({
      status: 'ready',
      trust: 'medium',
      monthlyIncome: 20_000,
      weakestMonth: { month: '2026-09', income: 15_000 },
      monthlyExpenses: 12_000,
      safeInstalment: 5_000,
      safeLoanAmount: 75_000,
    });
  });
});
