import { calibrationReport, type CalibrationRow } from './calibration.js';
import { fairnessReport, type FairnessRow, type GroupFigures } from './fairness.js';

const day = (n: number) => new Date(Date.UTC(2026, 10, 1 + n));

function rowsFor(group: Partial<FairnessRow['groups']>, n: number, opts: { approved: number; ready: number }): FairnessRow[] {
  return Array.from({ length: n }, (_, i) => ({
    receivedAt: day(0),
    decidedAt: day(10),
    status: i < opts.approved ? 'loan_given' : 'rejected',
    score: i < opts.ready ? 80 : 50,
    band: i < opts.ready ? 'ready' : 'getting_there',
    repayment: i < opts.ready ? 'on_time' : null,
    groups: group,
  }));
}

describe('monthly fairness report', () => {
  const rows = [
    ...rowsFor({ gender: 'female', area: 'rural', district: 'kolar' }, 40, { approved: 28, ready: 20 }),
    ...rowsFor({ gender: 'male', area: 'urban', district: 'mysuru' }, 30, { approved: 15, ready: 15 }),
    ...rowsFor({ gender: 'transgender', area: 'urban', district: 'mysuru' }, 3, { approved: 2, ready: 1 }),
  ];
  const report = fairnessReport('2026-11', rows);

  it('shows approval rate, share marked ready, score spread and days per group', () => {
    const female = report.dimensions.gender.find((g) => g.group === 'female') as GroupFigures;
    expect(female).toMatchObject({ files: 40, decided: 40, approvalRate: 70, readyShare: 50, averageDaysToDecision: 10, readyRepaidOnTimeRate: 100 });
    expect(female.bands).toEqual({ ready: 20, getting_there: 20, needs_work: 0 });
    expect(female.score.median).toBe(65);
  });

  it('hides small groups, and one more so the hidden one cannot be worked out from the total', () => {
    const gender = report.dimensions.gender;
    expect(gender.find((g) => g.group === 'transgender')).toEqual({ group: 'transgender', suppressed: true });
    // Only one group was too small, so the next smallest (male, 30) is hidden too.
    expect(gender.find((g) => g.group === 'male')).toEqual({ group: 'male', suppressed: true });
    expect(JSON.stringify(gender)).not.toMatch(/"files":3\b/);
  });

  it('flags gaps above 10 points between shown groups', () => {
    const area = report.gaps.filter((g) => g.dimension === 'area');
    const approval = area.find((g) => g.metric === 'approvalRate')!;
    expect(approval.highest).toEqual({ group: 'rural', value: 70 });
    expect(approval.lowest.group).toBe('urban');
    expect(approval.points).toBeCloseTo(18.5, 1);
    expect(approval.flagged).toBe(true);
    expect(report.flagged).toBeGreaterThan(0);
  });

  it('counts missing answers as "not given" and leaves them out of the gaps', () => {
    const r = fairnessReport('2026-11', [...rowsFor({ gender: 'female' }, 12, { approved: 6, ready: 6 }), ...rowsFor({}, 12, { approved: 12, ready: 12 })]);
    expect(r.dimensions.gender.map((g) => g.group).sort()).toEqual(['female', 'not_given']);
    expect(r.gaps.filter((g) => g.dimension === 'gender')).toEqual([]);
  });
});

describe('calibration report', () => {
  const rows = (n: number, band: CalibrationRow['band'], onTime: number): CalibrationRow[] =>
    Array.from({ length: n }, (_, i) => ({ band, score: 50, repayment: i < onTime ? 'on_time' : 'late', months: 6 }));

  it('says "not enough outcomes yet" until there are enough repayments', () => {
    expect(calibrationReport(rows(20, 'ready', 18), 'v1')).toEqual({ status: 'not_enough_outcomes', outcomes: 20, needed: 60, version: 'v1' });
    expect(calibrationReport([{ band: 'ready', score: 80, repayment: null, months: null }], 'v1').status).toBe('not_enough_outcomes');
  });

  it('compares on-time repayment by band once there are enough', () => {
    const r = calibrationReport([...rows(30, 'ready', 27), ...rows(20, 'getting_there', 15), ...rows(16, 'needs_work', 8)], 'v1');
    if (r.status !== 'ready') throw new Error('expected a report');
    expect(r.bands.map((b) => b.onTimeRate)).toEqual([50, 75, 90]);
    expect(r.ordered).toBe(true);
    expect(r.byCheckpoint.find((c) => c.months === 6)!.loans).toBe(66);
  });

  it('notices when a higher band repays worse', () => {
    const r = calibrationReport([...rows(30, 'ready', 15), ...rows(30, 'getting_there', 27)], 'v1');
    if (r.status !== 'ready') throw new Error('expected a report');
    expect(r.ordered).toBe(false);
  });
});
