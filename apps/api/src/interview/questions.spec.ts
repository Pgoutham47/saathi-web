import { factDef, type FactKey, type Facts, type FactValue } from '../profile/facts.js';
import { CATALOG } from '../schemes/catalog/index.js';
import { factsToAsk, rankSchemes } from '../schemes/engine.js';
import type { SchemeData } from '../schemes/scheme.schema.js';
import { interviewProgress, questionView } from './questions.js';

/** Runs the interview: answers each question from `answers` (or a plain default), and returns what was asked, in order. */
function interview(answers: Partial<Record<FactKey, FactValue>>, notSure: FactKey[] = []) {
  let facts: Facts = {};
  const skipped: FactKey[] = [];
  const asked: FactKey[] = [];
  for (let next = interviewProgress(facts, CATALOG, skipped).next; next; next = interviewProgress(facts, CATALOG, skipped).next) {
    asked.push(next.key);
    if (asked.length > 60) throw new Error('the interview does not end');
    if (notSure.includes(next.key)) {
      skipped.push(next.key);
      continue;
    }
    const value = answers[next.key] ?? (next.kind === 'boolean' ? false : next.kind === 'number' ? (next.min ?? 0) : next.kind === 'loans' ? true : next.options ? next.options[0].value : 'x');
    facts = { ...facts, [next.key]: value };
  }
  return { asked, facts };
}

const KOLAR_MAN = { district: 'kolar', area: 'rural', gender: 'male', age: 35, social_category: 'general', is_minority: false } as const;
const LOAN = { loan_amount: 50000, loan_purpose: 'machines', loan_default: false, govt_scheme_loan_5y: 'none', govt_employee_family: false } as const;

const tailor = { business_stage: 'running', activity_sector: 'services', activity: 'Tailoring shop', traditional_trade: 'tailor', business_age_years: 8, ...KOLAR_MAN, ...LOAN } as const;
const vendor = {
  business_stage: 'running',
  activity_sector: 'street_vending',
  activity: 'Vegetable cart',
  business_age_years: 4,
  ...KOLAR_MAN,
  gender: 'female',
  social_category: 'sc',
  ...LOAN,
  loan_amount: 15000,
  loan_purpose: 'stock',
} as const;
const pickles = {
  business_stage: 'new',
  activity_sector: 'manufacturing',
  activity: 'Pickles and papad at home',
  traditional_trade: 'none',
  food_processing: true,
  ...KOLAR_MAN,
  gender: 'female',
  ...LOAN,
} as const;

describe('the questions follow the business', () => {
  it('asks a tailor about the family trade straight after the trade, and nothing about food or vending', () => {
    const { asked } = interview({ ...tailor, family_trade: true });
    expect(asked.slice(0, 8)).toEqual(['business_stage', 'loan_purpose', 'funding_deadline', 'loan_amount', 'activity_sector', 'activity', 'traditional_trade', 'family_trade']);
    expect(asked).not.toContain('food_processing');
    expect(asked).not.toContain('vendor_proof');
  });

  it('asks a street vendor nothing about trades, food or factories', () => {
    const { asked } = interview(vendor);
    expect(asked.slice(0, asked.indexOf('district'))).toEqual(['business_stage', 'loan_purpose', 'funding_deadline', 'loan_amount', 'activity_sector', 'activity', 'business_age_years']);
  });

  it('skips the government-loan questions once PM Vishwakarma is out', () => {
    expect(interview({ ...tailor, family_trade: false }).asked).not.toContain('govt_employee_family');
    expect(interview({ ...tailor, family_trade: true }).asked).toEqual(expect.arrayContaining(['govt_scheme_loan_5y', 'govt_employee_family']));
  });

  it('asks a food maker the food questions, and not about vending', () => {
    const { asked } = interview(pickles);
    expect(asked).toContain('food_processing');
    expect(asked).not.toContain('vendor_proof');
  });

  it('gives different businesses different questions', () => {
    expect(interview(tailor).asked).not.toEqual(interview(vendor).asked);
  });

  it('asks everyone the questions the bank file, score and reports need', () => {
    for (const person of [tailor, vendor, pickles]) {
      const { asked } = interview(person);
      for (const key of ['district', 'area', 'gender', 'age', 'social_category', 'loan_amount', 'loan_purpose', 'loan_default', 'existing_loans'] as const) {
        expect(asked).toContain(key);
      }
    }
  });

  it('leaves no scheme a "maybe" that a question could have settled', () => {
    for (const person of [tailor, vendor, pickles]) {
      const { facts } = interview(person);
      for (const outcome of rankSchemes(CATALOG, facts).filter((o) => o.status === 'maybe')) {
        // Whatever is left is a question we never ask this person (the sensitive sanitation-work one, say).
        for (const key of outcome.missingFacts) expect(factDef(key).askIf?.(facts) ?? true).toBe(false);
      }
    }
  });

  it('settles PM Vishwakarma for the tailor in the interview', () => {
    const { facts } = interview({ ...tailor, family_trade: true });
    expect(rankSchemes(CATALOG, facts).find((o) => o.schemeId === 'pm-vishwakarma')!.status).toBe('eligible');
  });
});

describe('"not sure"', () => {
  it('is offered only on questions a scheme needs', () => {
    expect(questionView(factDef('family_trade')).canSkip).toBe(true);
    expect(questionView(factDef('loan_amount')).canSkip).toBe(false);
  });

  it('is not asked again, and the scheme stays a "maybe" that the results still offer', () => {
    const { asked, facts } = interview(tailor, ['family_trade']);
    expect(asked.filter((k) => k === 'family_trade')).toHaveLength(1);
    const vishwakarma = rankSchemes(CATALOG, facts).find((o) => o.schemeId === 'pm-vishwakarma')!;
    expect(vishwakarma.status).toBe('maybe');
    expect(vishwakarma.missingFacts).toEqual(['family_trade']);
  });
});

describe('factsToAsk', () => {
  const text = { en: 'x', kn: 'x', hi: 'x' };
  const source = { url: 'https://example.gov.in/rules.pdf', quote: 'The exact words.' };
  const scheme = {
    conditions: [
      { id: 'big', label: text, failReason: text, source, when: [{ fact: 'loan_amount', op: 'gt', value: 500000 }], all: [{ fact: 'mudra_tarun_repaid', op: 'eq', value: true }] },
    ],
  } as unknown as SchemeData;

  it('asks what decides whether a rule applies before what the rule needs', () => {
    expect(factsToAsk(scheme, {})).toEqual(['loan_amount']);
    expect(factsToAsk(scheme, { loan_amount: 900000 })).toEqual(['mudra_tarun_repaid']);
    expect(factsToAsk(scheme, { loan_amount: 50000 })).toEqual([]);
  });
});
