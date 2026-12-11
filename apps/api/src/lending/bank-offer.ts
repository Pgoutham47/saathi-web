import { z } from 'zod';
import type { IncomeSummary } from '../income/analysis/summary.js';

// The officer transcribes the bank's fixed monthly schedule, including any different final payment.
const money = z.number().min(0).max(100_000_000).refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 0.00001, 'Use rupees and paise');
export const bankTerms = z.object({
  principal: z.number().int().positive().max(100_000_000),
  annualRate: z.number().min(0).max(100),
  deductedFees: money,
  separateFees: money,
  months: z.number().int().min(1).max(600),
  instalment: money.refine((n) => n > 0),
  finalInstalment: money.refine((n) => n > 0),
  firstDue: z.iso.date(),
}).refine((t) => t.deductedFees < t.principal, 'Deductions must be less than the loan')
  .refine((t) => t.months !== 1 || t.finalInstalment === t.instalment, 'One payment must have one amount')
  .refine((t) => totals(t).repayments >= t.principal, 'Scheduled payments must cover the principal');
export type BankTerms = z.infer<typeof bankTerms>;
export interface SlowMonth { month: string; receipts: number; expenses: number }

export function slowMonth(summary: Pick<IncomeSummary, 'months' | 'monthlyExpenses' | 'trust'>): SlowMonth | null {
  if (!summary.trust || summary.trust === 'not_usable' || summary.monthlyExpenses == null) return null;
  let tightest: SlowMonth | null = null;
  for (const m of summary.months) {
    const expenses = Math.max(m.out, summary.monthlyExpenses);
    if (!tightest || m.income - expenses < tightest.receipts - tightest.expenses) tightest = { month: m.month, receipts: m.income, expenses };
  }
  return tightest;
}

export function totals(t: { principal: number; deductedFees: number; separateFees: number; months: number; instalment: number; finalInstalment: number }) {
  const paise = (v: number) => Math.round(v * 100);
  const payments = (t.months - 1) * paise(t.instalment) + paise(t.finalInstalment);
  return { netReceived: (paise(t.principal) - paise(t.deductedFees)) / 100, repayments: payments / 100,
    totalCost: (payments - paise(t.principal) + paise(t.deductedFees) + paise(t.separateFees)) / 100 };
}
