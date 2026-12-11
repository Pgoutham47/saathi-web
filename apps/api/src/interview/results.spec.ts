import type { Facts } from '../profile/facts.js';
import { CATALOG } from '../schemes/catalog/index.js';
import { buildResults } from './results.js';

const live = CATALOG.map((data, i) => ({ versionId: `v${i}`, version: 1, data }));
const shown = (facts: Facts) => Object.fromEntries(buildResults(live, facts, []).schemes.map((s) => [s.schemeId, s]));

const tailor: Facts = {
  business_stage: 'running',
  activity_sector: 'services',
  activity: 'tailoring shop',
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

describe('the sanitation-work question is asked only when relevant', () => {
  it('a tailor is not asked it, and the sanitation scheme is not shown', () => {
    const s = shown(tailor);
    expect(s.nskfdc).toBeUndefined();
    expect(Object.values(s).flatMap((r) => r.questions.map((q) => q.key))).not.toContain('safai_karamchari');
    // The other maybe still asks its one question.
    expect(s['pm-vishwakarma'].questions.map((q) => q.key)).toEqual(['family_trade']);
  });

  it('is not asked because of caste', () => {
    expect(shown({ ...tailor, social_category: 'sc' }).nskfdc).toBeUndefined();
  });

  it.each(['waste collection and scrap', 'ಕಸ ಸಂಗ್ರಹಣೆ', 'कबाड़ का काम', 'office cleaning'])('is asked when the work is "%s"', (activity) => {
    const nskfdc = shown({ ...tailor, activity }).nskfdc;
    expect(nskfdc.status).toBe('maybe');
    expect(nskfdc.questions.map((q) => q.key)).toEqual(['safai_karamchari']);
  });

  it('an applicant who says so to the agent still gets it', () => {
    expect(shown({ ...tailor, safai_karamchari: true }).nskfdc.status).toBe('eligible');
  });
});

describe('funding deadline', () => {
  it('puts a currently open, amount-fitting route before a subsidy opening after the deadline', () => {
    const example = live.find((s) => s.data.id === 'mudra')!;
    const open = { ...example, data: { ...example.data, id: 'open-loan', conditions: [], window: { kind: 'always' as const } } };
    const later = { ...example, data: { ...example.data, id: 'later', benefitType: 'subsidy' as const, conditions: [], window: { kind: 'periodic' as const, note: example.data.benefit, opens: '2027-03-01', closes: '2027-03-20' } } };
    const result = buildResults([later, open], { ...tailor, funding_deadline: '2027-02-01' }, [], '2027-01-20');
    expect(result.schemes.map((s) => s.schemeId)).toEqual(['open-loan', 'later']);
    expect(result.deadline).toBe('2027-02-01');
  });
});
