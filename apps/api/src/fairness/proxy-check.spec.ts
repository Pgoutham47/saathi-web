import { generateFakeApplicants, type FakeApplicant } from '../reports/seed/fake-data.js';
import { assertNoProxy, proxyCheck, ProxyCheckFailed, type ProxyRow } from './proxy-check.js';

/** Score inputs against protected attributes, from the fake test data (the same generator as the seed script). */
function rows(people: FakeApplicant[]): ProxyRow[] {
  return people
    .filter((p) => p.score)
    .map((p) => ({
      points: { ...Object.fromEntries(p.score!.parts.map((part) => [part.id, part.points])), score: p.score!.score },
      groups: {
        gender: String(p.facts.gender),
        social_category: p.facts.social_category === undefined ? undefined : String(p.facts.social_category),
        is_minority: p.facts.is_minority === undefined ? undefined : String(p.facts.is_minority),
        district: String(p.facts.district),
        area: String(p.facts.area),
      },
    }));
}

const until = new Date('2026-12-01T00:00:00Z');

describe('statistical proxy check', () => {
  it('passes on the realistic test data: no score input tracks gender, caste, religion or region', () => {
    const data = rows(generateFakeApplicants({ count: 2000, seed: 7, until, months: 12 }));
    expect(data.length).toBeGreaterThan(900);
    const result = assertNoProxy(data);
    expect(result.passed).toBe(true);
    expect(result.compared).toBeGreaterThan(100);
    // Everything stays below "medium" (0.5); show the largest so a drift is visible in the test output.
    expect(Math.abs(result.largest!.smd)).toBeLessThan(0.5);
  });

  it('passes for other seeds too (not a lucky draw)', () => {
    for (const seed of [1, 2, 3]) expect(proxyCheck(rows(generateFakeApplicants({ count: 1500, seed, until, months: 12 }))).passed).toBe(true);
  });

  it('fails loudly when an input stands in for gender', () => {
    const data = rows(generateFakeApplicants({ count: 1500, seed: 7, until, months: 12, leak: 'business_age_by_gender' }));
    expect(() => assertNoProxy(data)).toThrow(ProxyCheckFailed);
    expect(() => assertNoProxy(data)).toThrow(/business_age ~ gender=female/);
    const result = proxyCheck(data);
    expect(result.passed).toBe(false);
    expect(result.findings[0]).toMatchObject({ input: 'business_age', dimension: 'gender', level: 'fail' });
  });

  it('does not compare groups that are too small', () => {
    const tiny: ProxyRow[] = Array.from({ length: 40 }, (_, i) => ({ points: { score: i < 5 ? 0 : 100 }, groups: { gender: i < 5 ? 'transgender' : 'female' } }));
    expect(proxyCheck(tiny).compared).toBe(0);
  });
});
