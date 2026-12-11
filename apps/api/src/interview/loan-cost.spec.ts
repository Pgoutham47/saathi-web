import { compareWithBank, yearlyCost, yearlyRate } from './loan-cost.js';

describe('loan cost', () => {
  it('₹40,000 at 3% a month costs ₹14,400 a year (the plan\'s example)', () => {
    const loan = { amount: 40_000, rateBasisPoints: 300, ratePeriod: 'month' as const };
    expect(yearlyRate(loan)).toBe(36);
    expect(yearlyCost(loan)).toBe(14_400);
    expect(compareWithBank(loan)).toMatchObject({ bankExamplePercent: 12, bankExampleCost: 4_800, saving: 9_600 });
  });

  it('a yearly rate is used as given', () => {
    expect(yearlyCost({ amount: 100_000, rateBasisPoints: 2400, ratePeriod: 'year' })).toBe(24_000);
  });

  it('a cheap loan shows no saving', () => {
    expect(compareWithBank({ amount: 50_000, rateBasisPoints: 700, ratePeriod: 'year' }).saving).toBe(0);
  });
});
