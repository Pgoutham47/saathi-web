import { plan, progressed, type ApplicationSnapshot } from './planner.js';

const base: ApplicationSnapshot = { file: { missing: [], incomeRequired: false, incomeAdded: false, sent: false }, window: null, lending: null };
const keys = (s: ApplicationSnapshot) => plan(s).map((t) => t.key);

describe('The agent’s to-do list', () => {
  it('missing documents and income proof come before approval', () => {
    expect(keys({ ...base, file: { missing: ['quotation', 'photo'], incomeRequired: true, incomeAdded: false, sent: false } })).toEqual(['missing_documents', 'income_proof']);
    expect(plan({ ...base, file: { missing: ['quotation', 'photo'], incomeRequired: false, incomeAdded: false, sent: false } })[0].detail.missing).toEqual(['photo', 'quotation']);
    expect(keys({ ...base, file: { missing: [], incomeRequired: true, incomeAdded: true, sent: false } })).toEqual(['approval']);
    expect(keys(base)).toEqual(['approval']);
  });

  it('nothing to chase once sent, until the lender replies', () => {
    expect(keys({ ...base, file: { missing: [], incomeRequired: false, incomeAdded: false, sent: true } })).toEqual([]);
  });

  it('a scheme whose window is closed waits for it to open', () => {
    const closed = plan({ ...base, window: { schemeId: 'prerana', opens: '2027-01-15', state: 'closed' } }).find((t) => t.kind === 'scheme_window');
    expect(closed).toMatchObject({ key: 'scheme_window:prerana:2027-01-15', detail: { windowOpen: false } });
    const open = plan({ ...base, window: { schemeId: 'prerana', opens: '2027-01-15', state: 'open' } }).find((t) => t.kind === 'scheme_window');
    expect(open?.detail.windowOpen).toBe(true);
    expect(plan({ ...base, window: { schemeId: 'x', state: 'check' } }).some((t) => t.kind === 'scheme_window')).toBe(false);
  });

  const lending = (status: NonNullable<ApplicationSnapshot['lending']>['status'], extra: Partial<NonNullable<ApplicationSnapshot['lending']>> = {}): ApplicationSnapshot => ({
    file: null,
    window: null,
    lending: { fileId: 'f1', status, desk: 'lender', openRequestIds: [], lastStepAt: new Date('2026-12-01T00:00:00Z'), rejection: null, ...extra },
  });

  it('a lender request waits on the applicant; anything else open waits on the officer', () => {
    expect(plan(lending('waiting_on_applicant', { openRequestIds: ['r2', 'r1'] }))).toEqual([
      { kind: 'lender_request', key: 'lender_request:f1', waitingOn: 'applicant', detail: { fileId: 'f1', requestIds: ['r1', 'r2'] } },
    ]);
    for (const status of ['unrouted', 'received', 'reply_received', 'approved'] as const) {
      expect(plan(lending(status))[0]).toMatchObject({ kind: 'lender_reply', waitingOn: 'lender', since: new Date('2026-12-01T00:00:00Z') });
    }
    expect(plan(lending('subsidy_approved', { desk: 'agency' }))[0]).toMatchObject({ kind: 'lender_reply', waitingOn: 'agency' });
    expect(plan(lending('loan_given'))).toEqual([]);
    expect(plan(lending('subsidy_released'))).toEqual([]);
  });

  it('a rejection becomes "the next option" with the suggestion', () => {
    const tasks = plan({ ...lending('rejected', { rejection: { path: 'scheme', schemeId: 'pmegp', reason: 'income_too_low' } }), suggestion: { path: 'scheme', schemeId: 'mudra', status: 'eligible' } });
    expect(tasks).toEqual([
      {
        kind: 'next_option',
        key: 'next_option:f1',
        waitingOn: 'applicant',
        detail: { fileId: 'f1', rejectedSchemeId: 'pmegp', reason: 'income_too_low', suggestion: { path: 'scheme', schemeId: 'mudra', status: 'eligible' } },
      },
    ]);
  });

  it('progress means fewer things left', () => {
    expect(progressed('missing_documents', { missing: ['a', 'b'] }, { missing: ['b'] })).toBe(true);
    expect(progressed('missing_documents', { missing: ['b'] }, { missing: ['a', 'b'] })).toBe(false);
    expect(progressed('lender_request', { requestIds: ['1', '2'] }, { requestIds: ['2'] })).toBe(true);
    expect(progressed('approval', {}, {})).toBe(false);
  });
});
