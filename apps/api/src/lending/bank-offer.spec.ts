import { describe, expect, it } from 'vitest';
import { bankTerms, slowMonth, totals } from './bank-offer.js';

const terms = { principal: 1000, annualRate: 12, deductedFees: 10.1, separateFees: 5.05, months: 3, instalment: 350.05, finalInstalment: 340.45, firstDue: '2099-02-01' };

describe('the bank offer', () => {
  it('uses quoted payments and charges each fee once, to the paise', () => {
    expect(totals(terms)).toEqual({ netReceived: 989.9, repayments: 1040.55, totalCost: 55.7 });
    expect(bankTerms.safeParse(terms).success).toBe(true);
    expect(bankTerms.safeParse({ ...terms, months: 1, instalment: 1000, finalInstalment: 1100 }).success).toBe(false);
  });
  it('uses the month with the least cash after expenses', () => {
    const months = [{ month: '2026-05', income: 12000, out: 4000, steady: true }, { month: '2026-06', income: 15000, out: 12000, steady: true }];
    expect(slowMonth({ months, monthlyExpenses: 7000, trust: 'medium' })).toEqual({ month: '2026-06', receipts: 15000, expenses: 12000 });
    expect(slowMonth({ months, monthlyExpenses: 11000, trust: 'medium' })).toEqual({ month: '2026-05', receipts: 12000, expenses: 11000 });
    expect(slowMonth({ months, monthlyExpenses: null, trust: 'high' })).toBeNull();
    expect(slowMonth({ months, monthlyExpenses: 7000, trust: 'not_usable' })).toBeNull();
  });
});
