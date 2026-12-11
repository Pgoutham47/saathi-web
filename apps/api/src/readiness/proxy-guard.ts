import type { FactKey } from '../profile/facts.js';

/**
 * The run-time guard: the readiness score never sees gender, caste or social category, religion or minority status,
 * region or district, or name, and never sees a field that stands in for one. It refuses (throws) rather than score.
 *
 * Two lists, both published on /score:
 * - PROTECTED_FACTS: the protected attributes themselves.
 * - PROXY_FACTS: answers that are not protected but would stand in for one (why is written next to each).
 * The score reads only SCORE_FACTS (inputs.ts); a test checks those never overlap with these lists.
 */

export const PROTECTED_FACTS = {
  gender: 'gender',
  social_category: 'caste / social category',
  bc_category: 'caste / social category',
  is_minority: 'religion / minority status',
  minority_religion: 'religion / minority status',
  district: 'region',
  area: 'region (village or town)',
} as const satisfies Partial<Record<FactKey, string>>;

export const PROXY_FACTS = {
  traditional_trade: 'Many traditional trades are linked to particular castes.',
  family_trade: 'Learning a trade in the family follows caste-linked trades.',
  activity: 'Free text about the work can name a caste-linked trade or show gender.',
  activity_sector: 'Some kinds of work are done mostly by women (tailoring) or by particular castes.',
  safai_karamchari: 'Sanitation work is linked to caste.',
  bc_own_corporation: 'Asks about caste-based corporations.',
  corporation_benefit_before: 'Benefits from caste- and minority-based corporations.',
  shg_member: 'Self-help group members are mostly women.',
  odop_product: 'One District One Product depends on the district.',
  age: 'Not protected here, but left out: age is not a business or money fact.',
  education: 'Schooling follows gender, caste and region.',
  family_income: 'Household income follows caste and region; the business’s own statement is used instead.',
  govt_employee_family: 'About the family, not the business.',
} as const satisfies Partial<Record<FactKey, string>>;

/** Field names that must never appear anywhere in the score's inputs (also catches a renamed copy of a fact). */
const FORBIDDEN_NAMES = /gender|sex|caste|categor|religio|minority|district|region|area|village|pincode|name|lender_?type|trade|activity|shg/i;

const INPUT_KEYS = ['incomeTrust', 'monthlyIncome', 'weakestMonthIncome', 'safeInstalment', 'amountAsked', 'businessStage', 'businessAgeYears', 'loans', 'documents', 'repayments'];
const LOAN_KEYS = ['amount', 'rateBasisPoints', 'ratePeriod'];
const TRUST = [null, 'high', 'medium', 'low', 'not_usable'];
const STAGES = [null, 'running', 'new'];

export class ProxyGuardError extends Error {
  constructor(problem: string) {
    super(`Readiness score refused: ${problem}`);
    this.name = 'ProxyGuardError';
  }
}

const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const isNumOrNull = (v: unknown) => v === null || isNum(v);

/** Throws ProxyGuardError unless `inputs` has exactly the published fields with plain values. */
export function guardInputs(inputs: unknown): void {
  if (!inputs || typeof inputs !== 'object') throw new ProxyGuardError('no inputs');
  const o = inputs as Record<string, unknown>;
  scanNames(o, '');
  const keys = Object.keys(o).sort();
  const expected = [...INPUT_KEYS].sort();
  if (keys.join() !== expected.join()) throw new ProxyGuardError(`unexpected fields: ${keys.filter((k) => !INPUT_KEYS.includes(k)).join(', ') || 'missing fields'}`);
  if (!TRUST.includes(o.incomeTrust as string)) throw new ProxyGuardError('incomeTrust is not a trust level');
  if (!STAGES.includes(o.businessStage as string)) throw new ProxyGuardError('businessStage is not running/new');
  for (const k of ['monthlyIncome', 'weakestMonthIncome', 'safeInstalment', 'amountAsked', 'businessAgeYears']) {
    if (!isNumOrNull(o[k])) throw new ProxyGuardError(`${k} is not a number`);
  }
  if (!Array.isArray(o.loans)) throw new ProxyGuardError('loans is not a list');
  for (const loan of o.loans as Record<string, unknown>[]) {
    const extra = Object.keys(loan).filter((k) => !LOAN_KEYS.includes(k));
    if (extra.length) throw new ProxyGuardError(`loan has extra fields: ${extra.join(', ')}`);
    if (!isNum(loan.amount) || !isNum(loan.rateBasisPoints) || (loan.ratePeriod !== 'month' && loan.ratePeriod !== 'year')) throw new ProxyGuardError('loan is not amount and rate');
  }
  const docs = o.documents as Record<string, unknown>;
  if (!docs || Object.keys(docs).sort().join() !== 'done,needed' || !isNum(docs.needed) || !isNum(docs.done)) throw new ProxyGuardError('documents must be counts');
  const rep = o.repayments as Record<string, unknown>;
  if (!rep || Object.keys(rep).sort().join() !== 'late,onTime' || !isNum(rep.onTime) || !isNum(rep.late)) throw new ProxyGuardError('repayments must be counts');
}

function scanNames(value: unknown, path: string) {
  if (!value || typeof value !== 'object') return;
  for (const [k, v] of Object.entries(value)) {
    if (FORBIDDEN_NAMES.test(k)) throw new ProxyGuardError(`protected or proxy field "${path}${k}"`);
    scanNames(v, `${path}${k}.`);
  }
}
