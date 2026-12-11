import { overviewReport, reached, yearlySaving, type ReportApplication } from './reports.js';
import { generateFakeApplicants } from './seed/fake-data.js';
import { seedRefusal } from './seed/guard.js';

const nov = (d: number) => new Date(Date.UTC(2026, 10, d));
const app = (over: Partial<ReportApplication>): ReportApplication => ({ id: 'a', createdAt: nov(2), stage: 'interview', approved: false, segment: 'person_self', file: null, ...over });
const file = (over: Partial<NonNullable<ReportApplication['file']>> = {}) => ({ receivedAt: nov(5), decidedAt: null, status: 'received', rounds: 0, daysToDecision: null, loans: [], ...over });

describe('admin reports', () => {
  const apps: ReportApplication[] = [
    app({ id: '1' }),
    app({ id: '2', stage: 'results' }),
    app({ id: '3', stage: 'chosen' }),
    app({ id: '4', stage: 'chosen', approved: true }),
    app({ id: '5', stage: 'chosen', approved: true, segment: 'group_self', file: file({ loans: [{ amount: 20_000, rateBasisPoints: 300, ratePeriod: 'month' }], rounds: 2 }) }),
    app({ id: '6', stage: 'chosen', approved: true, segment: 'person_helper', file: file({ decidedAt: nov(20), status: 'loan_given', daysToDecision: 15, rounds: 1 }) }),
    app({ id: '7', createdAt: new Date(Date.UTC(2026, 9, 3)) }),
  ];

  it('knows the furthest step each application reached', () => {
    expect(apps.map(reached)).toEqual(['interview', 'results', 'documents', 'review', 'sent', 'decision', 'interview']);
  });

  it('counts files started, sent and finished in the month, and where people stopped', () => {
    const r = overviewReport(apps, '2026-11');
    expect(r.all).toMatchObject({ started: 6, sent: 2, finished: 1, approved: 1, rejected: 0 });
    expect(r.all.funnel).toEqual([
      { step: 'interview', reached: 6, stoppedHere: 1 },
      { step: 'results', reached: 5, stoppedHere: 1 },
      { step: 'documents', reached: 4, stoppedHere: 1 },
      { step: 'review', reached: 3, stoppedHere: 1 },
      { step: 'sent', reached: 2, stoppedHere: 1 },
      { step: 'decision', reached: 1, stoppedHere: 0 },
    ]);
    expect(overviewReport(apps, null).all.started).toBe(7);
  });

  it('shows the moneylender saving per file and the rounds and days per file', () => {
    // ₹20,000 at 3% a month: ₹7,200 a year, ₹2,400 at the bank example rate: saving ₹4,800.
    expect(yearlySaving([{ amount: 20_000, rateBasisPoints: 300, ratePeriod: 'month' }])).toBe(4_800);
    const r = overviewReport(apps, '2026-11');
    expect(r.all.savings).toEqual({ files: 2, filesWithSaving: 1, totalYearly: 4_800, averagePerFile: 2_400, medianWhereSaving: 4_800 });
    expect(r.all.followingTheMoney).toMatchObject({ files: 2, decided: 1, averageRounds: 1.5, filesWithNoRounds: 0, averageDaysToDecision: 15 });
  });

  it('breaks the numbers down for groups and helper-made applications', () => {
    const r = overviewReport(apps, '2026-11');
    expect(r.segments.group_self).toMatchObject({ started: 1, sent: 1 });
    expect(r.segments.person_helper).toMatchObject({ started: 1, finished: 1 });
    expect(r.segments.person_self.started).toBe(4);
    expect(r.segments.group_helper.started).toBe(0);
  });
});

describe('fake test data', () => {
  const until = new Date('2026-12-01T00:00:00Z');
  const people = generateFakeApplicants({ count: 400, seed: 7, until, months: 12 });

  it('is clearly fake and the same every time', () => {
    expect(people.every((p) => p.name.startsWith('FAKE-SEED '))).toBe(true);
    expect(generateFakeApplicants({ count: 400, seed: 7, until, months: 12 })).toEqual(people);
  });

  it('spreads across districts, gender, categories, groups, helpers and every step', () => {
    const count = (f: (p: (typeof people)[number]) => unknown) => new Set(people.map(f)).size;
    expect(count((p) => p.facts.district)).toBeGreaterThanOrEqual(8);
    expect(count((p) => p.facts.gender)).toBe(3);
    expect(count((p) => p.facts.social_category)).toBeGreaterThanOrEqual(4);
    expect(people.some((p) => p.kind === 'group')).toBe(true);
    expect(people.some((p) => p.helper)).toBe(true);
    expect(people.filter((p) => p.file?.repayments.length).length).toBeGreaterThan(20);
    expect(people.some((p) => p.stage === 'interview')).toBe(true);
    expect(people.every((p) => p.createdAt < until)).toBe(true);
  });
});

describe('fake data guard', () => {
  const ok = { DATABASE_URL: 'postgres://u@localhost/saathi_web_test_p7' };
  it('runs only when asked, never in production, only on a test or dev database', () => {
    expect(seedRefusal(ok, ['--yes-fake-data'])).toBeNull();
    expect(seedRefusal(ok, [])).toMatch(/--yes-fake-data/);
    expect(seedRefusal({ ...ok, NODE_ENV: 'production' }, ['--yes-fake-data'])).toMatch(/production/);
    expect(seedRefusal({ DATABASE_URL: 'postgres://u@db/saathi_web' }, ['--yes-fake-data'])).toMatch(/does not look like/);
    expect(seedRefusal({ DATABASE_URL: 'postgres://u@db/saathi_web', SEED_FAKE_DATABASES: 'saathi_web' }, ['--yes-fake-data'])).toBeNull();
    expect(seedRefusal({ DATABASE_URL: 'postgres://u@db/saathi_dev' }, ['--yes-fake-data'])).toBeNull();
  });
});
