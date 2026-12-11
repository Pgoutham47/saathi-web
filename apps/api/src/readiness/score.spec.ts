import { SCORE_CONFIG, SCORE_INPUT_IDS } from './config.js';
import { inputsFrom, type ScoreSource } from './inputs.js';
import { bandOf, exampleInstalment, scoreReadiness } from './score.js';

const tailor = (over: Partial<ScoreSource> = {}): ScoreSource => ({
  facts: {
    business_stage: 'running',
    business_age_years: 8,
    loan_amount: 50_000,
    gender: 'female',
    social_category: 'general',
    is_minority: false,
    district: 'kolar',
    area: 'rural',
    activity_sector: 'services',
    traditional_trade: 'tailor',
  },
  loans: [{ amount: 20_000, rateBasisPoints: 300, ratePeriod: 'month' }],
  income: { trust: 'high', monthlyIncome: 38_333, weakestMonth: { month: '2026-08', income: 29_400 }, safeInstalment: 5_800 },
  documents: { needed: 4, done: 4 },
  repayments: { onTime: 0, late: 0 },
  ...over,
});

describe('readiness score', () => {
  it('has fixed published weights that add up to 100, one per input, and says it is not calibrated', () => {
    expect(SCORE_CONFIG.inputs.map((i) => i.id)).toEqual([...SCORE_INPUT_IDS]);
    expect(SCORE_CONFIG.inputs.reduce((s, i) => s + i.weight, 0)).toBe(100);
    expect(SCORE_CONFIG.calibrated).toBe(false);
    const s = scoreReadiness(inputsFrom(tailor()));
    expect(s.calibrated).toBe(false);
    expect(s.label.en).toMatch(/not yet calibrated/i);
    expect(s.notADecision.en).toMatch(/not a loan decision/i);
    expect(s.version).toBe(SCORE_CONFIG.version);
  });

  it('scores the Kolar tailor with a plain reason for every input, in three languages', () => {
    const s = scoreReadiness(inputsFrom(tailor()));
    expect(s.parts).toHaveLength(SCORE_INPUT_IDS.length);
    for (const p of s.parts) {
      expect(p.points).toBeGreaterThanOrEqual(0);
      expect(p.points).toBeLessThanOrEqual(p.weight);
      for (const lang of ['en', 'kn', 'hi'] as const) expect(p.reason[lang].length).toBeGreaterThan(5);
    }
    const byId = Object.fromEntries(s.parts.map((p) => [p.id, p]));
    expect(byId.income_trust.points).toBe(20);
    expect(byId.instalment_cover.reason.en).toContain('₹5,800');
    expect(byId.existing_loan_burden.reason.en).toContain('36% a year');
    expect(byId.repayment_history.points).toBe(2.5);
    expect(s.score).toBeGreaterThanOrEqual(70);
    expect(s.band).toBe('ready');
  });

  it('gives no income points, and a tip, before income proof is added', () => {
    const s = scoreReadiness(inputsFrom(tailor({ income: null, documents: { needed: 4, done: 2 } })));
    const byId = Object.fromEntries(s.parts.map((p) => [p.id, p]));
    expect(byId.income_trust).toMatchObject({ points: 0, measured: false });
    expect(byId.income_trust.tip?.en).toMatch(/e-statement/);
    expect(byId.documents_complete.points).toBe(5);
    expect(byId.existing_loan_burden.points).toBeCloseTo(7, 1);
    expect(s.band).toBe('needs_work');
  });

  it('does not change when gender, caste, religion, region, kind of work or the kind of lender change', () => {
    const base = scoreReadiness(inputsFrom(tailor())).score;
    const variants: Record<string, unknown[]> = {
      gender: ['male', 'transgender', undefined],
      social_category: ['sc', 'st', 'obc'],
      is_minority: [true],
      minority_religion: ['muslim', 'christian'],
      district: ['kalaburagi', 'bengaluru_urban', 'udupi'],
      area: ['urban'],
      activity_sector: ['manufacturing', 'street_vending'],
      traditional_trade: ['potter', 'none'],
      safai_karamchari: [true],
      shg_member: [true],
      age: [22, 58],
      education: ['none', 'graduate'],
    };
    for (const [key, values] of Object.entries(variants)) {
      for (const value of values) {
        const src = tailor();
        src.facts = { ...src.facts, [key]: value };
        expect(scoreReadiness(inputsFrom(src)).score, `${key}=${String(value)}`).toBe(base);
      }
    }
    for (const lenderType of ['moneylender', 'shg', 'bank', 'mfi']) {
      const src = tailor({ loans: [{ amount: 20_000, rateBasisPoints: 300, ratePeriod: 'month', lenderType } as ScoreSource['loans'][number]] });
      expect(scoreReadiness(inputsFrom(src)).score).toBe(base);
    }
  });

  it('is the same every time for the same inputs', () => {
    expect(scoreReadiness(inputsFrom(tailor()))).toEqual(scoreReadiness(inputsFrom(tailor())));
  });

  it('gives fewer points when the safe instalment cannot carry the amount asked', () => {
    const big = scoreReadiness(inputsFrom(tailor({ facts: { business_stage: 'running', business_age_years: 8, loan_amount: 500_000 } })));
    const cover = big.parts.find((p) => p.id === 'instalment_cover')!;
    expect(exampleInstalment(500_000)).toBeGreaterThan(5_800);
    expect(cover.points).toBe(0);
    expect(cover.tip?.en).toMatch(/smaller amount/);
  });

  it('uses earlier repayments: all on time gives full points, late ones fewer', () => {
    const onTime = scoreReadiness(inputsFrom(tailor({ repayments: { onTime: 3, late: 0 } }))).parts.find((p) => p.id === 'repayment_history')!;
    const late = scoreReadiness(inputsFrom(tailor({ repayments: { onTime: 1, late: 2 } }))).parts.find((p) => p.id === 'repayment_history')!;
    expect(onTime.points).toBe(5);
    expect(late.points).toBeCloseTo(1.7, 1);
  });

  it('puts scores in bands at the published cuts', () => {
    expect(bandOf(70)).toBe('ready');
    expect(bandOf(69)).toBe('getting_there');
    expect(bandOf(40)).toBe('getting_there');
    expect(bandOf(39)).toBe('needs_work');
  });

  it('treats a new business as not started, whatever years were typed', () => {
    const s = scoreReadiness(inputsFrom(tailor({ facts: { business_stage: 'new', business_age_years: 20, loan_amount: 50_000 } })));
    expect(s.parts.find((p) => p.id === 'business_age')!.points).toBe(2);
  });
});
