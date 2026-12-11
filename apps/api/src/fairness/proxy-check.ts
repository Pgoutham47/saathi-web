import type { ScoreInputId } from '../readiness/config.js';
import { groupBy, round3, smd } from './stats.js';

/**
 * The statistical proxy check: does any score input (or the score) differ so much between groups of gender, caste,
 * religion or region that it could stand in for them? For every input and every group with enough people, it compares
 * the group's points with everyone else's (standardised mean difference). Above FAIL it fails loudly.
 *
 * The run-time guard (readiness/proxy-guard.ts) stops protected fields from reaching the score; this check catches an
 * allowed field that behaves like one in the data.
 */

export const PROXY_CHECK = {
  /**
   * |SMD| at or above this, and still above `watch` after allowing for chance (3 standard errors), fails: the input
   * stands in for the attribute. The allowance keeps hundreds of comparisons on small groups from failing by luck.
   */
  fail: 0.5,
  /** |SMD| at or above this: watch it in the monthly report. */
  watch: 0.25,
  /** Groups smaller than this are not compared (too noisy). */
  minGroup: 30,
};

export const PROTECTED_DIMENSIONS = ['gender', 'social_category', 'is_minority', 'district', 'area'] as const;
export type ProtectedDimension = (typeof PROTECTED_DIMENSIONS)[number];

export interface ProxyRow {
  /** Points per input, and the total under "score". */
  points: Partial<Record<ScoreInputId | 'score', number>>;
  groups: Partial<Record<ProtectedDimension, string>>;
}

export interface ProxyFinding {
  input: ScoreInputId | 'score';
  dimension: ProtectedDimension;
  group: string;
  n: number;
  smd: number;
  level: 'ok' | 'watch' | 'fail';
}

export interface ProxyCheckResult {
  rows: number;
  passed: boolean;
  /** Every comparison at watch level or above, worst first. */
  findings: ProxyFinding[];
  /** The largest |SMD| seen, whatever its level. */
  largest: ProxyFinding | null;
  compared: number;
}

export function proxyCheck(rows: ProxyRow[], opts = PROXY_CHECK): ProxyCheckResult {
  const inputs = [...new Set(rows.flatMap((r) => Object.keys(r.points)))] as (ScoreInputId | 'score')[];
  const all: ProxyFinding[] = [];
  for (const dimension of PROTECTED_DIMENSIONS) {
    const known = rows.filter((r) => r.groups[dimension] !== undefined && r.groups[dimension] !== '');
    const groups = groupBy(known, (r) => r.groups[dimension]!);
    for (const [group, members] of groups) {
      const others = known.filter((r) => r.groups[dimension] !== group);
      if (members.length < opts.minGroup || others.length < opts.minGroup) continue;
      for (const input of inputs) {
        const value = (r: ProxyRow) => r.points[input] ?? 0;
        const d = round3(smd(members.map(value), others.map(value)));
        const size = Math.abs(d);
        const chance = 3 * Math.sqrt(1 / members.length + 1 / others.length);
        const level = size >= opts.fail && size - chance >= opts.watch ? 'fail' : size >= opts.watch ? 'watch' : 'ok';
        all.push({ input, dimension, group, n: members.length, smd: d, level });
      }
    }
  }
  const sorted = all.sort((a, b) => Math.abs(b.smd) - Math.abs(a.smd));
  return { rows: rows.length, passed: !sorted.some((f) => f.level === 'fail'), findings: sorted.filter((f) => f.level !== 'ok'), largest: sorted[0] ?? null, compared: sorted.length };
}

export class ProxyCheckFailed extends Error {
  constructor(readonly result: ProxyCheckResult) {
    const worst = result.findings
      .filter((f) => f.level === 'fail')
      .map((f) => `${f.input} ~ ${f.dimension}=${f.group} (SMD ${f.smd}, n=${f.n})`)
      .join('; ');
    super(`Proxy check FAILED: a score input stands in for a protected attribute: ${worst}`);
    this.name = 'ProxyCheckFailed';
  }
}

/** Throws ProxyCheckFailed (with every failing input and group) unless the check passes. */
export function assertNoProxy(rows: ProxyRow[], opts = PROXY_CHECK): ProxyCheckResult {
  const result = proxyCheck(rows, opts);
  if (!result.passed) throw new ProxyCheckFailed(result);
  return result;
}
