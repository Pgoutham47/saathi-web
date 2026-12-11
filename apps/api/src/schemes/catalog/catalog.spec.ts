import { runSchemeTests } from '../engine.js';
import { schemeDataSchema } from '../scheme.schema.js';
import { CATALOG } from './index.js';

describe('scheme catalog', () => {
  it.each(CATALOG.map((s) => [s.id, s] as const))('%s has a valid shape', (_id, scheme) => {
    const parsed = schemeDataSchema.safeParse(scheme);
    expect(parsed.success ? [] : parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)).toEqual([]);
  });

  it.each(CATALOG.map((s) => [s.id, s] as const))('%s passes its own test cases', (_id, scheme) => {
    expect(runSchemeTests(scheme)).toEqual([]);
  });

  it('every scheme cites its sources on every condition', () => {
    for (const scheme of CATALOG) for (const c of scheme.conditions) expect(c.source.quote.length).toBeGreaterThan(5);
  });

  it('scheme ids are unique', () => {
    expect(new Set(CATALOG.map((s) => s.id)).size).toBe(CATALOG.length);
  });
});