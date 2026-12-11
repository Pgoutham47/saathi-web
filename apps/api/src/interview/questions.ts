import { FACTS, type FactDef, type FactKey, type Facts, type Text } from '../profile/facts.js';
import { evaluateScheme, factsToAsk } from '../schemes/engine.js';
import type { SchemeData } from '../schemes/scheme.schema.js';

/** A question as the web app needs it: no functions, every language. */
export interface QuestionView {
  key: FactKey;
  kind: FactDef['kind'];
  question: Text;
  hint?: Text;
  options?: FactDef['options'];
  min?: number;
  max?: number;
  unit?: FactDef['unit'];
  /** The applicant may answer "not sure": only questions a scheme needs, never those asked of everyone. */
  canSkip: boolean;
}

/** The answer that means "I don't know": the question is not asked again, and the scheme stays a "maybe" with it. */
export const NOT_SURE = 'not_sure';

export function questionView(def: FactDef): QuestionView {
  const { key, kind, question, hint, options, min, max, unit } = def;
  return { key, kind, question, hint, options, min, max, unit, canSkip: !def.core };
}

/**
 * The questions still to ask, in order, and how far along the applicant is.
 *
 * Fixed rules choose, not the agent: a question is asked if everyone is asked it (core), or if a scheme that still
 * fits this business could turn on it. So the questions follow the business, and a question that can't change any
 * result is not asked. `skipped` are the questions the applicant answered "not sure".
 */
export function interviewProgress(facts: Facts, schemes: SchemeData[], skipped: readonly string[] = []) {
  const needed = new Set<FactKey>();
  for (const scheme of schemes) {
    if (evaluateScheme(scheme, facts).status !== 'maybe') continue;
    for (const key of factsToAsk(scheme, facts)) needed.add(key);
  }
  const askable = FACTS.filter((f) => f.askIf?.(facts) ?? true);
  const answered = askable.filter((f) => facts[f.key] !== undefined).length;
  const missing = askable.filter((f) => facts[f.key] === undefined && !skipped.includes(f.key) && (f.core || f.key === 'funding_deadline' || needed.has(f.key)));
  return { next: missing[0] ?? null, answered, left: missing.length };
}
