import { FACTS, type FactKey, type Facts, type FactValue } from '../profile/facts.js';
import type { Check, Condition, SchemeData } from './scheme.schema.js';

/**
 * The rules engine. Fixed rules decide eligibility; the agent only explains what this returns.
 *
 * Each condition is met, not met, or unknown (an answer it needs is missing).
 * All met → eligible. Any not met → not eligible. Otherwise → maybe, with the questions that settle it.
 */

export type ConditionResult = 'met' | 'not_met' | 'unknown' | 'not_applicable';
export type SchemeStatus = 'eligible' | 'maybe' | 'not_eligible';

export interface ConditionOutcome {
  id: string;
  result: ConditionResult;
  /** Answers this condition reads that are still missing. */
  missing: FactKey[];
}

export interface SchemeOutcome {
  schemeId: string;
  status: SchemeStatus;
  conditions: ConditionOutcome[];
  /** The questions that would settle a "maybe", in interview order. */
  missingFacts: FactKey[];
  /** The scheme's limit covers the amount asked for (or there is no limit / no amount yet). */
  amountFits: boolean;
}

type Tri = 'yes' | 'no' | 'unknown';

function checkValue(check: Check, value: FactValue | undefined): Tri {
  if (value === undefined) return 'unknown';
  const same = (a: unknown, b: unknown) => String(a) === String(b);
  switch (check.op) {
    case 'eq':
      return same(value, check.value) ? 'yes' : 'no';
    case 'neq':
      return same(value, check.value) ? 'no' : 'yes';
    case 'in':
      return (check.value as unknown[]).some((v) => same(v, value)) ? 'yes' : 'no';
    case 'not_in':
      return (check.value as unknown[]).some((v) => same(v, value)) ? 'no' : 'yes';
    default: {
      const a = Number(value);
      const b = Number(check.value);
      if (!Number.isFinite(a) || !Number.isFinite(b)) return 'unknown';
      const ok = { gte: a >= b, lte: a <= b, gt: a > b, lt: a < b }[check.op];
      return ok ? 'yes' : 'no';
    }
  }
}

const allOf = (results: Tri[]): Tri =>
  results.includes('no') ? 'no' : results.includes('unknown') ? 'unknown' : 'yes';
const anyOf = (results: Tri[]): Tri =>
  results.includes('yes') ? 'yes' : results.includes('unknown') ? 'unknown' : 'no';

const factOrder = new Map(FACTS.map((f, i) => [f.key, i]));
const byInterviewOrder = (a: FactKey, b: FactKey) => (factOrder.get(a) ?? 0) - (factOrder.get(b) ?? 0);

export function evaluateCondition(condition: Condition, facts: Facts): ConditionOutcome {
  const missingOf = (checks: Check[] = []) => checks.filter((c) => facts[c.fact] === undefined).map((c) => c.fact);

  const applies = allOf((condition.when ?? []).map((c) => checkValue(c, facts[c.fact])));
  if (applies === 'no') return { id: condition.id, result: 'not_applicable', missing: [] };

  const checks = condition.all ?? condition.any ?? [];
  const results = checks.map((c) => checkValue(c, facts[c.fact]));
  const verdict = condition.all ? allOf(results) : anyOf(results);

  // A failing check decides it whether or not the condition applies... only if it applies; if we don't know
  // whether it applies, the condition can't fail yet, but it isn't met either.
  if (applies === 'unknown') {
    if (verdict === 'yes') return { id: condition.id, result: 'met', missing: [] };
    return { id: condition.id, result: 'unknown', missing: [...new Set([...missingOf(condition.when), ...missingOf(checks)])] };
  }
  if (verdict === 'yes') return { id: condition.id, result: 'met', missing: [] };
  if (verdict === 'no') return { id: condition.id, result: 'not_met', missing: [] };
  return { id: condition.id, result: 'unknown', missing: [...new Set(missingOf(checks))] };
}

export function evaluateScheme(scheme: SchemeData, facts: Facts): SchemeOutcome {
  const conditions = scheme.conditions.map((c) => evaluateCondition(c, facts));
  const status: SchemeStatus = conditions.some((c) => c.result === 'not_met')
    ? 'not_eligible'
    : conditions.some((c) => c.result === 'unknown')
      ? 'maybe'
      : 'eligible';
  const missingFacts =
    status === 'maybe' ? [...new Set(conditions.flatMap((c) => c.missing))].sort(byInterviewOrder) : [];
  const amount = typeof facts.loan_amount === 'number' ? facts.loan_amount : undefined;
  const amountFits = amount === undefined || scheme.maxLoan === undefined || amount <= scheme.maxLoan;
  return { schemeId: scheme.id, status, conditions, missingFacts, amountFits };
}

/**
 * The answers that could move a "maybe" scheme on now. Where we don't yet know whether a condition applies
 * (a rule only for loans above ₹10 lakh, say), only what decides that: the rest may never be needed.
 */
export function factsToAsk(scheme: SchemeData, facts: Facts): FactKey[] {
  const keys = new Set<FactKey>();
  for (const condition of scheme.conditions) {
    if (evaluateCondition(condition, facts).result !== 'unknown') continue;
    const when = condition.when ?? [];
    const gateOpen = allOf(when.map((c) => checkValue(c, facts[c.fact]))) !== 'unknown';
    for (const c of gateOpen ? (condition.all ?? condition.any ?? []) : when) if (facts[c.fact] === undefined) keys.add(c.fact);
  }
  return [...keys];
}

const STATUS_RANK: Record<SchemeStatus, number> = { eligible: 0, maybe: 1, not_eligible: 2 };
const BENEFIT_RANK: Record<SchemeData['benefitType'], number> = { subsidy: 0, interest: 1, loan: 2 };

/** Eligible first, then maybe, then not eligible; within each, subsidy before lower interest before plain loan, then fit with the amount. */
export function rankSchemes(schemes: SchemeData[], facts: Facts): SchemeOutcome[] {
  const byId = new Map(schemes.map((s) => [s.id, s]));
  return schemes
    .map((s) => evaluateScheme(s, facts))
    .sort(
      (a, b) =>
        STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
        BENEFIT_RANK[byId.get(a.schemeId)!.benefitType] - BENEFIT_RANK[byId.get(b.schemeId)!.benefitType] ||
        Number(b.amountFits) - Number(a.amountFits) ||
        a.schemeId.localeCompare(b.schemeId),
    );
}

/** Runs a scheme's own test cases. Returns the failures (empty when all pass). */
export function runSchemeTests(scheme: SchemeData): string[] {
  const failures: string[] = [];
  for (const test of scheme.tests) {
    const outcome = evaluateScheme(scheme, test.facts as Facts);
    if (outcome.status !== test.expect) {
      failures.push(`${test.name}: expected ${test.expect}, got ${outcome.status}`);
      continue;
    }
    if (test.because) {
      const wanted = test.expect === 'not_eligible' ? 'not_met' : 'unknown';
      const actual = outcome.conditions.filter((c) => c.result === wanted).map((c) => c.id).sort();
      const expected = [...test.because].sort();
      if (actual.join() !== expected.join()) {
        failures.push(`${test.name}: expected ${wanted} [${expected.join(', ')}], got [${actual.join(', ')}]`);
      }
    }
  }
  return failures;
}

export type WindowState = { state: 'open' } | { state: 'closed'; opens?: string } | { state: 'paused' } | { state: 'check' };

/** Whether applications are open on `today` (YYYY-MM-DD). */
export function windowState(window: SchemeData['window'], today: string): WindowState {
  switch (window.kind) {
    case 'always':
      return { state: 'open' };
    case 'paused':
      return { state: 'paused' };
    case 'unconfirmed':
      return { state: 'check' };
    case 'periodic':
      if (window.opens && window.closes) {
        if (today >= window.opens && today <= window.closes) return { state: 'open' };
        return { state: 'closed', ...(today < window.opens ? { opens: window.opens } : {}) };
      }
      return { state: 'check' };
  }
}
