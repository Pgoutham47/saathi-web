import { FACT_KEYS } from '../profile/facts.js';
import { SCORE_CONFIG } from './config.js';
import { inputsFrom, SCORE_FACTS, type ScoreInputs } from './inputs.js';
import { guardInputs, PROTECTED_FACTS, PROXY_FACTS, ProxyGuardError } from './proxy-guard.js';
import { scoreReadiness } from './score.js';

const good = (): ScoreInputs => ({
  incomeTrust: 'medium',
  monthlyIncome: 20_000,
  weakestMonthIncome: 15_000,
  safeInstalment: 2_000,
  amountAsked: 50_000,
  businessStage: 'running',
  businessAgeYears: 4,
  loans: [{ amount: 10_000, rateBasisPoints: 1200, ratePeriod: 'year' }],
  documents: { needed: 3, done: 3 },
  repayments: { onTime: 0, late: 0 },
});

describe('proxy guard', () => {
  it('reads only business and money answers, none of them protected or a stand-in', () => {
    const banned = new Set([...Object.keys(PROTECTED_FACTS), ...Object.keys(PROXY_FACTS)]);
    expect(SCORE_FACTS.filter((k) => banned.has(k))).toEqual([]);
    expect(SCORE_FACTS).toEqual(['business_stage', 'business_age_years', 'loan_amount']);
  });

  it('names real interview answers in its lists (so a renamed fact is noticed)', () => {
    for (const key of [...Object.keys(PROTECTED_FACTS), ...Object.keys(PROXY_FACTS), ...SCORE_FACTS]) expect(FACT_KEYS).toContain(key);
    for (const key of ['gender', 'social_category', 'is_minority', 'minority_religion', 'district', 'area']) expect(Object.keys(PROTECTED_FACTS)).toContain(key);
  });

  it('documents why each published input is not a proxy', () => {
    for (const input of SCORE_CONFIG.inputs) {
      expect(input.whyNotProxy.length).toBeGreaterThan(40);
      expect(input.source.length).toBeGreaterThan(5);
    }
  });

  it('lets the published inputs through', () => {
    expect(() => guardInputs(good())).not.toThrow();
  });

  it.each([
    ['a protected field', { ...good(), gender: 'female' }],
    ['a renamed region field', { ...good(), districtCode: 'kolar' }],
    ['a nested caste field', { ...good(), documents: { needed: 3, done: 3, casteCertificate: 1 } }],
    ['who lent the money', { ...good(), loans: [{ amount: 1, rateBasisPoints: 1, ratePeriod: 'year', lenderType: 'shg' }] }],
    ['an unknown field', { ...good(), schoolYears: 8 }],
    ['a district hidden in a value', { ...good(), businessStage: 'kolar' }],
    ['a word where a number belongs', { ...good(), businessAgeYears: 'female' }],
    ['a missing field', (({ repayments: _r, ...rest }) => rest)(good())],
  ])('refuses %s, loudly', (_what, inputs) => {
    expect(() => guardInputs(inputs)).toThrow(ProxyGuardError);
    expect(() => scoreReadiness(inputs as ScoreInputs)).toThrow(/Readiness score refused/);
  });

  it('copies no protected answer and not the kind of lender into the inputs', () => {
    const inputs = inputsFrom({
      facts: { business_stage: 'running', business_age_years: 2, loan_amount: 30_000, gender: 'female', social_category: 'sc', district: 'kolar', area: 'rural', is_minority: true },
      loans: [{ amount: 5_000, rateBasisPoints: 300, ratePeriod: 'month', lenderType: 'moneylender' } as never],
      income: null,
      documents: { needed: 3, done: 1 },
      repayments: { onTime: 0, late: 0 },
    });
    const text = JSON.stringify(inputs);
    for (const word of ['female', 'sc"', 'kolar', 'rural', 'moneylender', 'gender', 'district']) expect(text).not.toContain(word);
  });
});
