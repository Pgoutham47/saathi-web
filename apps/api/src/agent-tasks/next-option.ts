import type { AgentTaskDetail } from '../db/schema.js';
import type { Results } from '../interview/results.js';

export type Suggestion = NonNullable<AgentTaskDetail['suggestion']>;

/**
 * After a rejection: the next option that fits. The rules engine's own results for the applicant's answers (re-run
 * fresh), without the scheme that was rejected: the best eligible or "maybe" scheme whose loan size fits and that
 * isn't paused, open ones first; otherwise the plain bank loan (unless that was what got rejected). The agent only
 * suggests; the applicant chooses.
 */
export function suggestNextOption(results: Results, rejected: { path: 'scheme' | 'bank_loan'; schemeId: string | null; reason?: string | null }): Suggestion | null {
  if (['income_too_low', 'existing_loans', 'documents', 'credit_history', 'other'].includes(rejected.reason ?? '')) return null;
  const candidates = results.schemes.filter(
    (s) => s.schemeId !== rejected.schemeId && (s.status === 'eligible' || s.status === 'maybe') && s.amountFits && s.window.state !== 'paused' && s.window.state !== 'closed',
  );
  // Prefer a confirmed open window over a window that needs checking.
  const best = candidates.find((s) => s.window.state === 'open') ?? candidates[0];
  if (best) return { path: 'scheme', schemeId: best.schemeId, status: best.status === 'eligible' ? 'eligible' : 'maybe' };
  return rejected.path === 'bank_loan' ? null : { path: 'bank_loan' };
}
