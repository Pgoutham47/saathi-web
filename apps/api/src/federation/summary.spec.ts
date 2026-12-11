import { isStuck, stuckFirst, type ApplicationSummary } from './summary.js';

const base = (over: Partial<ApplicationSummary>): ApplicationSummary => ({
  applicationId: 'a',
  stage: 'chosen',
  path: 'scheme',
  schemeId: 'mudra',
  fileStatus: null,
  waitingFor: [],
  alerts: [],
  stuck: false,
  daysWaiting: 0,
  updatedAt: new Date('2026-12-01'),
  ...over,
});

describe('stuck applications', () => {
  it('stuck: a helper alert, or a follow-up that did not move it', () => {
    expect(isStuck(base({ alerts: [{ id: 'x', reason: 'missing_documents', waitingOn: 'applicant', daysWaiting: 7 }] }))).toBe(true);
    expect(isStuck(base({ waitingFor: [{ kind: 'lender_reply', step: 'followed_up', daysWaiting: 4 }] }))).toBe(true);
    expect(isStuck(base({ waitingFor: [{ kind: 'missing_documents', step: 'reminded', daysWaiting: 1 }] }))).toBe(false);
    // A decided file is never stuck.
    expect(isStuck(base({ fileStatus: 'loan_given', alerts: [{ id: 'x', reason: 'lender_reply', waitingOn: 'lender', daysWaiting: 9 }] }))).toBe(false);
  });

  it('lists stuck first (longest waiting first), then open items, then the rest, then no application', () => {
    const items = [
      { name: 'none', summary: null },
      { name: 'calm', summary: base({ updatedAt: new Date('2026-12-05') }) },
      { name: 'waiting', summary: base({ waitingFor: [{ kind: 'approval', step: 'open', daysWaiting: 2 }], daysWaiting: 2 }) },
      { name: 'stuck3', summary: base({ stuck: true, daysWaiting: 3 }) },
      { name: 'stuck9', summary: base({ stuck: true, daysWaiting: 9 }) },
    ];
    expect(stuckFirst(items).map((i) => i.name)).toEqual(['stuck9', 'stuck3', 'waiting', 'calm', 'none']);
  });
});
