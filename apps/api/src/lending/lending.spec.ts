import { deskFor, pickRoute, routeKeys, type RouteRule } from './channels.js';
import { deskFigures, fileFigures } from './figures.js';
import { guaranteeFor } from './guarantee.js';
import { dueCheckpoints } from './lending.service.js';
import { canDo, isDecided, statusAfterReply, waitingOn } from './moves.js';

const d = (s: string) => new Date(s);

describe('routing', () => {
  it('sends bank-routed schemes and the plain loan to a lender, the rest to an agency', () => {
    expect(deskFor({ path: 'scheme', schemeId: 'mudra' })).toBe('lender');
    expect(deskFor({ path: 'scheme', schemeId: 'stand-up-india' })).toBe('lender');
    expect(deskFor({ path: 'bank_loan' })).toBe('lender');
    expect(deskFor({ path: 'scheme', schemeId: 'pmegp' })).toBe('agency');
    expect(deskFor({ path: 'scheme', schemeId: 'adcl-self-employment' })).toBe('agency');
    expect(deskFor({ path: 'scheme', schemeId: 'something-new' })).toBe('agency');
    expect(routeKeys({ path: 'scheme', schemeId: 'mudra' })).toEqual(['mudra', '@lender']);
    expect(routeKeys({ path: 'bank_loan' })).toEqual(['bank_loan', '@lender']);
  });

  it('picks the most specific rule: scheme in the district, scheme anywhere, desk default in the district, desk default anywhere', () => {
    const rules: RouteRule[] = [
      { routeKey: '@lender', district: null, organisationId: 'any-bank' },
      { routeKey: '@lender', district: 'kolar', organisationId: 'kolar-bank' },
      { routeKey: 'mudra', district: null, organisationId: 'mudra-anywhere' },
      { routeKey: 'mudra', district: 'mysuru', organisationId: 'mudra-mysuru' },
    ];
    const keys = routeKeys({ path: 'scheme', schemeId: 'mudra' });
    expect(pickRoute(rules, keys, 'mysuru')?.organisationId).toBe('mudra-mysuru');
    expect(pickRoute(rules, keys, 'kolar')?.organisationId).toBe('mudra-anywhere');
    expect(pickRoute(rules, routeKeys({ path: 'bank_loan' }), 'kolar')?.organisationId).toBe('kolar-bank');
    expect(pickRoute(rules, routeKeys({ path: 'bank_loan' }), 'udupi')?.organisationId).toBe('any-bank');
    expect(pickRoute(rules, routeKeys({ path: 'bank_loan' }), null)?.organisationId).toBe('any-bank');
    expect(pickRoute(rules, routeKeys({ path: 'scheme', schemeId: 'pmegp' }), 'kolar')).toBeNull();
  });
});

describe('guarantee note', () => {
  it('names the guarantee that fits the loan', () => {
    expect(guaranteeFor({ path: 'scheme', schemeId: 'mudra' }, false).scheme).toBe('CGFMU');
    expect(guaranteeFor({ path: 'scheme', schemeId: 'stand-up-india' }, true).scheme).toBe('CGSSI');
    const plain = guaranteeFor({ path: 'bank_loan' }, false);
    expect(plain.scheme).toBe('CGTMSE');
    expect(plain.text).toContain('Udyam registration is not on the file');
    expect(guaranteeFor({ path: 'bank_loan' }, true).text).not.toContain('not on the file');
  });
});

describe('what an officer can do, and when', () => {
  it('allows asking and deciding only while the file is open', () => {
    expect(canDo('ask', 'received', 'lender')).toBe(true);
    expect(canDo('ask', 'reply_received', 'lender')).toBe(true);
    expect(canDo('ask', 'approved', 'lender')).toBe(false);
    expect(canDo('decide', 'waiting_on_applicant', 'agency')).toBe(true);
    expect(canDo('decide', 'rejected', 'agency')).toBe(false);
    expect(canDo('ask', 'unrouted', 'lender')).toBe(false);
  });

  it('keeps loans for lenders and subsidies for agencies, in order', () => {
    expect(canDo('loan', 'approved', 'lender')).toBe(false);
    expect(canDo('offer', 'approved', 'lender')).toBe(true);
    expect(canDo('loan', 'offer_accepted', 'lender')).toBe(true);
    expect(canDo('loan', 'offer_pending', 'lender')).toBe(false);
    expect(canDo('loan', 'approved', 'agency')).toBe(false);
    expect(canDo('subsidy_approve', 'approved', 'agency')).toBe(true);
    expect(canDo('subsidy_release', 'approved', 'agency')).toBe(false);
    expect(canDo('subsidy_release', 'subsidy_approved', 'agency')).toBe(true);
    expect(canDo('repayment', 'loan_given', 'lender')).toBe(true);
    expect(canDo('repayment', 'approved', 'lender')).toBe(false);
  });

  it('knows who has to act', () => {
    expect(statusAfterReply(1)).toBe('waiting_on_applicant');
    expect(statusAfterReply(0)).toBe('reply_received');
    expect(waitingOn('waiting_on_applicant', 'lender')).toBe('applicant');
    expect(waitingOn('reply_received', 'lender')).toBe('officer');
    expect(waitingOn('unrouted', 'agency')).toBe('admin');
    expect(waitingOn('loan_given', 'lender')).toBeNull();
    expect(isDecided('approved')).toBe(true);
    expect(isDecided('received')).toBe(false);
  });
});

describe('following the money', () => {
  it('counts items asked together as one round, and the days of each', () => {
    const figures = fileFigures({ receivedAt: d('2026-12-01T10:00:00Z'), decidedAt: d('2026-12-08T10:00:00Z') }, [
      { round: 1, askedAt: d('2026-12-02T10:00:00Z'), answeredAt: d('2026-12-03T10:00:00Z') },
      { round: 1, askedAt: d('2026-12-02T10:00:00Z'), answeredAt: d('2026-12-04T22:00:00Z') },
      { round: 2, askedAt: d('2026-12-05T10:00:00Z'), answeredAt: d('2026-12-06T10:00:00Z') },
    ]);
    expect(figures).toEqual({ rounds: 2, roundDays: [2.5, 1], daysOpen: 7, daysToDecision: 7 });
  });

  it('counts an open round up to now, and has no decision days until decided', () => {
    const now = d('2026-12-05T10:00:00Z');
    const figures = fileFigures({ receivedAt: d('2026-12-01T10:00:00Z'), decidedAt: null }, [{ round: 1, askedAt: d('2026-12-02T10:00:00Z'), answeredAt: null }], now);
    expect(figures).toEqual({ rounds: 1, roundDays: [3], daysOpen: 4, daysToDecision: null });
  });

  it('adds up a desk', () => {
    const totals = deskFigures([
      { status: 'approved', figures: { rounds: 1, roundDays: [1], daysOpen: 4, daysToDecision: 4 } },
      { status: 'rejected', figures: { rounds: 0, roundDays: [], daysOpen: 2, daysToDecision: 2 } },
      { status: 'waiting_on_applicant', figures: { rounds: 2, roundDays: [1, 2], daysOpen: 9, daysToDecision: null } },
    ]);
    expect(totals).toEqual({ files: 3, decided: 2, waitingOnApplicant: 1, totalRounds: 3, averageRounds: 1, averageDaysToDecision: 3, filesWithNoRounds: 1 });
  });
});

describe('repayment checkpoints', () => {
  it('opens each checkpoint once that many months have passed', () => {
    const now = d('2027-06-15T00:00:00Z');
    expect(dueCheckpoints('2026-12-10', [], now)).toEqual([3, 6]);
    expect(dueCheckpoints('2026-12-10', [3], now)).toEqual([6]);
    expect(dueCheckpoints('2026-06-01', [], now)).toEqual([3, 6, 12]);
    expect(dueCheckpoints(null, [], now)).toEqual([]);
  });
});
