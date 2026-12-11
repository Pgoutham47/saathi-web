import type { Facts } from '../profile/facts.js';
import { CATALOG } from './catalog/index.js';
import { evaluateCondition, rankSchemes, windowState } from './engine.js';
import type { Condition } from './scheme.schema.js';

const source = { url: 'https://example.gov.in/rules.pdf', quote: 'The exact words.' };
const text = { en: 'x', kn: 'x', hi: 'x' };
const condition = (c: Partial<Condition>): Condition => ({ id: 'c', label: text, failReason: text, source, ...c }) as Condition;

describe('evaluateCondition', () => {
  it('all: met, not met, unknown', () => {
    const c = condition({ all: [{ fact: 'age', op: 'gte', value: 18 }, { fact: 'loan_default', op: 'eq', value: false }] });
    expect(evaluateCondition(c, { age: 30, loan_default: false }).result).toBe('met');
    expect(evaluateCondition(c, { age: 16, loan_default: false }).result).toBe('not_met');
    expect(evaluateCondition(c, { age: 30 })).toEqual({ id: 'c', result: 'unknown', missing: ['loan_default'] });
    // A failing check decides it even when another answer is missing.
    expect(evaluateCondition(c, { age: 16 }).result).toBe('not_met');
  });

  it('any: one yes is enough; unknown only if nothing says yes', () => {
    const c = condition({ any: [{ fact: 'gender', op: 'eq', value: 'female' }, { fact: 'social_category', op: 'in', value: ['sc', 'st'] }] });
    expect(evaluateCondition(c, { gender: 'female' }).result).toBe('met');
    expect(evaluateCondition(c, { gender: 'male' }).result).toBe('unknown');
    expect(evaluateCondition(c, { gender: 'male', social_category: 'general' }).result).toBe('not_met');
  });

  it('when: skipped if it does not apply; unknown applicability only blocks a failing check', () => {
    const c = condition({ when: [{ fact: 'loan_amount', op: 'gt', value: 1_000_000 }], all: [{ fact: 'mudra_tarun_repaid', op: 'eq', value: true }] });
    expect(evaluateCondition(c, { loan_amount: 50_000 }).result).toBe('not_applicable');
    expect(evaluateCondition(c, { loan_amount: 1_500_000 }).result).toBe('unknown');
    expect(evaluateCondition(c, { loan_amount: 1_500_000, mudra_tarun_repaid: false }).result).toBe('not_met');
    expect(evaluateCondition(c, { mudra_tarun_repaid: true }).result).toBe('met');
    expect(evaluateCondition(c, { mudra_tarun_repaid: false })).toEqual({ id: 'c', result: 'unknown', missing: ['loan_amount'] });
  });
});

describe('windowState', () => {
  const note = text;
  it('reads each kind of window', () => {
    expect(windowState({ kind: 'always' }, '2026-12-07')).toEqual({ state: 'open' });
    expect(windowState({ kind: 'paused', note }, '2026-12-07')).toEqual({ state: 'paused' });
    expect(windowState({ kind: 'unconfirmed', note }, '2026-12-07')).toEqual({ state: 'check' });
    const w = { kind: 'periodic' as const, opens: '2026-10-30', closes: '2026-11-30', note };
    expect(windowState(w, '2026-11-15')).toEqual({ state: 'open' });
    expect(windowState(w, '2026-12-07')).toEqual({ state: 'closed' });
    expect(windowState(w, '2026-10-01')).toEqual({ state: 'closed', opens: '2026-10-30' });
  });
});

describe('the Kolar tailor (Phase 1 "done when")', () => {
  const tailor: Facts = {
    business_stage: 'running',
    activity_sector: 'services',
    activity: 'Tailoring shop',
    traditional_trade: 'tailor',
    business_age_years: 8,
    district: 'kolar',
    area: 'rural',
    gender: 'male',
    age: 35,
    social_category: 'general',
    is_minority: false,
    loan_amount: 50_000,
    loan_purpose: 'machines',
    loan_default: false,
    govt_scheme_loan_5y: 'none',
    govt_employee_family: false,
    existing_loans: true,
  };
  const results = new Map(rankSchemes(CATALOG, tailor).map((r) => [r.schemeId, r]));

  it('MUDRA eligible, PMEGP not eligible (new units only), Vishwakarma maybe with one question', () => {
    expect(results.get('mudra')!.status).toBe('eligible');
    const pmegp = results.get('pmegp')!;
    expect(pmegp.status).toBe('not_eligible');
    expect(pmegp.conditions.find((c) => c.result === 'not_met')!.id).toBe('new_unit');
    const vishwakarma = results.get('pm-vishwakarma')!;
    expect(vishwakarma.status).toBe('maybe');
    expect(vishwakarma.missingFacts).toEqual(['family_trade']);
  });

  it('ranks maybe below eligible and the rest after', () => {
    const order = rankSchemes(CATALOG, tailor).map((r) => r.status);
    expect(order).toEqual([...order].sort((a, b) => ['eligible', 'maybe', 'not_eligible'].indexOf(a) - ['eligible', 'maybe', 'not_eligible'].indexOf(b)));
    expect(order[0]).toBe('eligible');
  });
});

/** Every scheme's status for one applicant, so a new scheme or a changed rule shows up here. */
const statuses = (facts: Facts) => Object.fromEntries(rankSchemes(CATALOG, facts).map((r) => [r.schemeId, r.status]));
const outcome = (facts: Facts, id: string) => rankSchemes(CATALOG, facts).find((r) => r.schemeId === id)!;
const notMet = (facts: Facts, id: string) => outcome(facts, id).conditions.filter((c) => c.result === 'not_met').map((c) => c.id);

describe('the Kolar tailor across the Phase 6 catalog', () => {
  const tailor: Facts = {
    business_stage: 'running',
    activity_sector: 'services',
    traditional_trade: 'tailor',
    business_age_years: 8,
    district: 'kolar',
    area: 'rural',
    gender: 'male',
    age: 35,
    social_category: 'general',
    is_minority: false,
    loan_amount: 50_000,
    loan_purpose: 'machines',
    loan_default: false,
    govt_scheme_loan_5y: 'none',
    govt_employee_family: false,
    existing_loans: true,
  };

  it('no new scheme makes him eligible; only the sanitation-work question stays open', () => {
    const s = statuses(tailor);
    expect(Object.entries(s).filter(([, v]) => v === 'eligible').map(([k]) => k)).toEqual(['mudra']);
    expect(Object.entries(s).filter(([, v]) => v === 'maybe').map(([k]) => k).sort()).toEqual(['nskfdc', 'pm-vishwakarma']);
    expect(outcome(tailor, 'nskfdc').missingFacts).toEqual(['safai_karamchari']);
  });

  it('is not asked the food, group or corporation questions', () => {
    expect(notMet(tailor, 'pmfme')).toEqual(['food_processing']);
    expect(notMet(tailor, 'dbcdc-self-employment')).toEqual(['bc_category']);
    expect(notMet(tailor, 'karnataka-industrial-policy')).toEqual(['manufacturing']);
    expect(notMet(tailor, 'stree-shakti')).toEqual(['woman']);
  });
});

describe('an SC woman vegetable vendor in Mysuru', () => {
  const vendor: Facts = {
    business_stage: 'running',
    activity_sector: 'street_vending',
    traditional_trade: 'none',
    business_age_years: 5,
    district: 'mysuru',
    area: 'urban',
    gender: 'female',
    age: 34,
    social_category: 'sc',
    is_minority: false,
    loan_amount: 50_000,
    loan_purpose: 'stock',
    loan_default: false,
    govt_scheme_loan_5y: 'none',
    govt_employee_family: false,
    existing_loans: true,
    // Follow-ups her results asked for
    vendor_proof: true,
    family_income: 150_000,
    shg_member: true,
    corporation_benefit_before: 'no',
  };

  it('gets the expected result from every scheme', () => {
    expect(statuses(vendor)).toEqual({
      mudra: 'eligible',
      'pm-svanidhi': 'eligible',
      udyogini: 'eligible',
      'adcl-self-employment': 'eligible',
      'prerana-sc': 'eligible',
      'stree-shakti': 'eligible',
      nsfdc: 'eligible',
      nskfdc: 'maybe',
      pmegp: 'not_eligible',
      'stand-up-india': 'not_eligible',
      'pm-vishwakarma': 'not_eligible',
      cmegp: 'not_eligible',
      'kmvstdc-self-employment': 'not_eligible',
      'dbcdc-self-employment': 'not_eligible',
      'kmdc-self-employment': 'not_eligible',
      'swavalambi-sarathi-sc': 'not_eligible',
      'swavalambi-sarathi-st': 'not_eligible',
      'swavalambi-sarathi-bc': 'not_eligible',
      'swavalambi-sarathi-minority': 'not_eligible',
      'prerana-st': 'not_eligible',
      'shg-bank-linkage': 'not_eligible',
      pmfme: 'not_eligible',
      'karnataka-industrial-policy': 'not_eligible',
      nbcfdc: 'not_eligible',
      nmdfc: 'not_eligible',
      nstfdc: 'not_eligible',
    });
  });

  it('fails the SC schemes only on the right rule', () => {
    expect(notMet(vendor, 'swavalambi-sarathi-sc')).toEqual(['vehicle']);
    // NRLM bank linkage with interest help is for rural groups.
    expect(notMet(vendor, 'shg-bank-linkage')).toEqual(['rural']);
  });

  it('above the urban income limit, the Ambedkar corporation says no but NSFDC still says yes', () => {
    const richer = { ...vendor, family_income: 250_000 };
    expect(notMet(richer, 'adcl-self-employment')).toEqual(['income_urban']);
    expect(outcome(richer, 'nsfdc').status).toBe('eligible');
  });

  it('without the SHG answer, the group schemes ask for it', () => {
    const { shg_member: _, ...noShg } = vendor;
    expect(outcome(noShg, 'prerana-sc').missingFacts).toEqual(['shg_member']);
    expect(outcome(noShg, 'stree-shakti').missingFacts).toEqual(['shg_member']);
  });
});

describe('a new food-processing unit in Belagavi', () => {
  const unit: Facts = {
    business_stage: 'new',
    activity_sector: 'manufacturing',
    traditional_trade: 'none',
    district: 'belagavi',
    area: 'rural',
    gender: 'male',
    age: 40,
    social_category: 'obc',
    is_minority: false,
    loan_amount: 800_000,
    loan_purpose: 'start',
    loan_default: false,
    govt_scheme_loan_5y: 'none',
    govt_employee_family: false,
    existing_loans: true,
    // Follow-ups his results asked for
    education: '10th',
    family_income: 400_000,
    first_business: true,
    got_govt_subsidy_before: false,
    bc_category: 'cat_2a',
    bc_own_corporation: false,
    food_processing: true,
    workers: 4,
    family_got_pmfme: false,
    odop_product: true,
    ip_excluded_activity: false,
  };

  it('gets the expected result from every scheme', () => {
    expect(statuses(unit)).toEqual({
      mudra: 'eligible',
      pmegp: 'eligible',
      cmegp: 'eligible',
      pmfme: 'eligible',
      'karnataka-industrial-policy': 'eligible',
      nbcfdc: 'eligible',
      nskfdc: 'maybe',
      'stand-up-india': 'not_eligible',
      'pm-svanidhi': 'not_eligible',
      'pm-vishwakarma': 'not_eligible',
      udyogini: 'not_eligible',
      'adcl-self-employment': 'not_eligible',
      'kmvstdc-self-employment': 'not_eligible',
      'dbcdc-self-employment': 'not_eligible',
      'kmdc-self-employment': 'not_eligible',
      'swavalambi-sarathi-sc': 'not_eligible',
      'swavalambi-sarathi-st': 'not_eligible',
      'swavalambi-sarathi-bc': 'not_eligible',
      'swavalambi-sarathi-minority': 'not_eligible',
      'prerana-sc': 'not_eligible',
      'prerana-st': 'not_eligible',
      'stree-shakti': 'not_eligible',
      'shg-bank-linkage': 'not_eligible',
      nsfdc: 'not_eligible',
      nmdfc: 'not_eligible',
      nstfdc: 'not_eligible',
    });
  });

  it('the Devaraj Urs corporation says no only on income', () => {
    expect(notMet(unit, 'dbcdc-self-employment')).toEqual(['income_rural']);
  });

  it('before the food follow-ups, PMFME is a maybe that asks them', () => {
    const { food_processing: _a, workers: _b, family_got_pmfme: _c, odop_product: _d, ...early } = unit;
    expect(outcome(early, 'pmfme').status).toBe('maybe');
    expect(outcome(early, 'pmfme').missingFacts).toEqual(['food_processing', 'odop_product', 'workers', 'family_got_pmfme']);
  });

  it('in Bengaluru Urban the Industrial Policy gives nothing; with 12 workers PMFME says no', () => {
    expect(notMet({ ...unit, district: 'bengaluru_urban' }, 'karnataka-industrial-policy')).toEqual(['location']);
    expect(notMet({ ...unit, workers: 12 }, 'pmfme')).toEqual(['under_10_workers']);
  });
});
