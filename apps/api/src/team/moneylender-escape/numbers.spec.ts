import type { TeamQuestion } from '../types.js';
import { escapeDigest, escapeNumbers, hasCostlyLoan, instalment, type EscapeInputs } from './numbers.js';

const moneylender = { id: 'L-ml', lenderType: 'moneylender' as const, amount: 50_000, rateBasisPoints: 300, ratePeriod: 'month' as const };
const shg = { id: 'L-shg', lenderType: 'shg' as const, amount: 20_000, rateBasisPoints: 100, ratePeriod: 'month' as const };
const bank = { id: 'L-bank', lenderType: 'bank' as const, amount: 30_000, rateBasisPoints: 1000, ratePeriod: 'year' as const };

const base: EscapeInputs = {
  loans: [moneylender, shg, bank],
  loanAmount: 100_000,
  loanPurpose: 'stock',
  path: 'scheme',
  schemeId: 'mudra',
  safeInstalment: 5800,
  weakestMonth: { month: '2026-08', income: 29_400 },
};

describe('the moneylender escape numbers', () => {
  it('works out each loan’s cost now and on the new loan', () => {
    const n = escapeNumbers(base);
    expect(n.newRatePercent).toBe(12);
    expect(n.newMonths).toBe(36);
    // ₹50,000 at 3% a month is 36% a year: ₹18,000. At 12% it would be ₹6,000.
    expect(n.loans[0]).toEqual({
      ref: 'l1', loanId: 'L-ml', lenderType: 'moneylender', amount: 50_000, ratePercent: 36,
      yearlyCostNow: 18_000, yearlyCostNew: 6_000, savingPerYear: 12_000, savingPerMonth: 1_000, costly: true,
    });
    // 1% a month is 12% a year: no dearer than the new loan, so no saving.
    expect(n.loans[1]).toMatchObject({ ref: 'l2', ratePercent: 12, yearlyCostNow: 2_400, yearlyCostNew: 2_400, savingPerYear: 0, costly: false });
    // A bank loan at 10% a year is cheaper than the example: never "costly", never a negative saving.
    expect(n.loans[2]).toMatchObject({ ref: 'l3', ratePercent: 10, yearlyCostNow: 3_000, yearlyCostNew: 3_600, savingPerYear: 0, savingPerMonth: 0, costly: false });
  });

  it('adds up the costly loans only', () => {
    const n = escapeNumbers({ ...base, loans: [moneylender, shg, { ...moneylender, id: 'L-ml2', amount: 10_000, rateBasisPoints: 500 }] });
    // ₹10,000 at 5% a month: ₹6,000 a year now, ₹1,200 at 12%.
    expect(n.costly).toEqual({ amount: 60_000, yearlyCostNow: 24_000, yearlyCostNew: 7_200, savingPerYear: 16_800, savingPerMonth: 1_400 });
    expect(hasCostlyLoan(n)).toBe(true);
    expect(hasCostlyLoan(escapeNumbers({ ...base, loans: [shg, bank] }))).toBe(false);
  });

  it('checks the new loan’s instalment against the safe instalment', () => {
    // ₹1,00,000 over 36 months at 12%: ₹3,322 a month.
    expect(instalment(100_000, 12, 36)).toBe(3322);
    expect(instalment(36_000, 0, 36)).toBe(1000);
    const n = escapeNumbers(base);
    expect(n.newLoan).toEqual({ amount: 100_000, instalment: 3322 });
    expect(n.carry).toBe('yes');
    expect(n.spare).toBe(5800 - 3322);
    // ₹50,000 of costly debt at ₹2,478 a month: 21 months at most.
    expect(n.monthsToClear).toBe(21);
  });

  it('says no when the instalment is too big, and can’t say without income proof or an amount', () => {
    expect(escapeNumbers({ ...base, safeInstalment: 3000 })).toMatchObject({ carry: 'no', spare: null, monthsToClear: null });
    expect(escapeNumbers({ ...base, safeInstalment: null })).toMatchObject({ carry: 'unknown', spare: null, monthsToClear: null });
    expect(escapeNumbers({ ...base, loanAmount: null })).toMatchObject({ newLoan: null, carry: 'unknown' });
    // Exactly enough carries it, but leaves nothing to repay faster with.
    expect(escapeNumbers({ ...base, safeInstalment: 3322 })).toMatchObject({ carry: 'yes', spare: 0, monthsToClear: null });
  });

  it('gives no months when paying off would take too long', () => {
    expect(escapeNumbers({ ...base, safeInstalment: 3400 }).monthsToClear).toBeNull();
  });

  it('flags a loan asked for to repay a costly loan', () => {
    expect(escapeNumbers(base).purposeIsRepay).toBe(false);
    expect(escapeNumbers({ ...base, loanPurpose: 'repay_costly_loan' }).purposeIsRepay).toBe(true);
  });

  it('works with no loans at all', () => {
    const n = escapeNumbers({ ...base, loans: [] });
    expect(n.loans).toEqual([]);
    expect(n.costly.savingPerYear).toBe(0);
    expect(hasCostlyLoan(n)).toBe(false);
  });
});

describe('the escape digest', () => {
  const answered: TeamQuestion = { id: 'a1', question: { en: 'Was it for stock?', local: '…' }, about: ['l1'], answer: 'Yes, cloth', answeredAt: '2026-12-16T00:00:00Z' };

  it('changes with loans, the amount, the choice, income and answers, not with loan order or open questions', () => {
    const d = escapeDigest(base, []);
    expect(escapeDigest({ ...base, loans: [...base.loans].reverse() }, [])).toBe(d);
    expect(escapeDigest(base, [{ ...answered, answer: null, answeredAt: null }])).toBe(d);
    expect(escapeDigest({ ...base, loans: [moneylender] }, [])).not.toBe(d);
    expect(escapeDigest({ ...base, loans: [{ ...moneylender, amount: 40_000 }, shg, bank] }, [])).not.toBe(d);
    expect(escapeDigest({ ...base, loanAmount: 80_000 }, [])).not.toBe(d);
    expect(escapeDigest({ ...base, loanPurpose: 'machines' }, [])).not.toBe(d);
    expect(escapeDigest({ ...base, path: 'bank_loan', schemeId: null }, [])).not.toBe(d);
    expect(escapeDigest({ ...base, safeInstalment: 4000 }, [])).not.toBe(d);
    expect(escapeDigest(base, [answered])).not.toBe(d);
  });
});
