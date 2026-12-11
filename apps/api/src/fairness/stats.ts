/** Small statistics helpers for the fairness, calibration and proxy checks. Plain arithmetic, no libraries. */

export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

export function sd(xs: number[]) {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1));
}

/** The value at fraction q (0..1) of the sorted list, by linear interpolation. */
export function quantile(xs: number[], q: number) {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

export const round1 = (n: number) => Math.round(n * 10) / 10;
export const round3 = (n: number) => Math.round(n * 1000) / 1000;
/** A share as a percentage with one decimal, or null when there is nothing to divide by. */
export const pct = (part: number, whole: number) => (whole ? round1((part / whole) * 100) : null);

/**
 * Standardised mean difference of one group against everyone else: (mean in group − mean outside) / pooled SD.
 * 0.2 is small, 0.5 medium, 0.8 large. 0 when there is no spread at all.
 */
export function smd(inGroup: number[], outGroup: number[]) {
  if (!inGroup.length || !outGroup.length) return 0;
  const n1 = inGroup.length;
  const n2 = outGroup.length;
  const pooled = Math.sqrt(((n1 - 1) * sd(inGroup) ** 2 + (n2 - 1) * sd(outGroup) ** 2) / Math.max(1, n1 + n2 - 2));
  if (pooled === 0) return mean(inGroup) === mean(outGroup) ? 0 : Infinity;
  return (mean(inGroup) - mean(outGroup)) / pooled;
}

export function groupBy<T>(rows: T[], key: (r: T) => string) {
  const out = new Map<string, T[]>();
  for (const r of rows) {
    const k = key(r);
    out.set(k, [...(out.get(k) ?? []), r]);
  }
  return out;
}
