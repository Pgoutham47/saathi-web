import type { Results, SchemeResult } from '../interview/results.js';
import { suggestNextOption } from './next-option.js';

const scheme = (schemeId: string, status: SchemeResult['status'], extra: Partial<SchemeResult> = {}) =>
  ({ schemeId, status, amountFits: true, window: { state: 'open' }, ...extra }) as SchemeResult;
const results = (...schemes: SchemeResult[]): Results => ({ schemes, loans: [] });

describe('The next option after a rejection', () => {
  it('the best other scheme that fits, never the rejected one', () => {
    expect(suggestNextOption(results(scheme('pmegp', 'eligible'), scheme('mudra', 'eligible')), { path: 'scheme', schemeId: 'pmegp' })).toEqual({
      path: 'scheme',
      schemeId: 'mudra',
      status: 'eligible',
    });
  });

  it('skips not eligible, too small and paused schemes; prefers open windows', () => {
    const r = results(
      scheme('a', 'not_eligible'),
      scheme('b', 'eligible', { amountFits: false }),
      scheme('c', 'eligible', { window: { state: 'paused' } }),
      scheme('d', 'eligible', { window: { state: 'closed', opens: '2027-02-01' } }),
      scheme('e', 'maybe'),
    );
    expect(suggestNextOption(r, { path: 'scheme', schemeId: 'x' })).toEqual({ path: 'scheme', schemeId: 'e', status: 'maybe' });
    expect(suggestNextOption(results(scheme('d', 'eligible', { window: { state: 'closed' } })), { path: 'scheme', schemeId: 'x' })).toEqual({ path: 'bank_loan' });
  });

  it('the plain bank loan when no scheme fits, and nothing when the bank loan was what got rejected', () => {
    expect(suggestNextOption(results(scheme('pmegp', 'eligible')), { path: 'scheme', schemeId: 'pmegp' })).toEqual({ path: 'bank_loan' });
    expect(suggestNextOption(results(), { path: 'bank_loan', schemeId: null })).toBeNull();
  });
});
