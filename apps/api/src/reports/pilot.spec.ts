import { csvCell, filesCsv, pilotReport, summaryCsv } from './pilot.js';
import type { ReportApplication } from './reports.js';

const day = (d: number) => new Date(Date.UTC(2026, 11, d));
const now = day(31);
const app = (over: Partial<ReportApplication>): ReportApplication => ({
  id: 'a',
  createdAt: day(1),
  stage: 'interview',
  approved: false,
  segment: 'person_self',
  file: null,
  district: 'kolar',
  lastActiveAt: day(30),
  closed: false,
  ...over,
});
const file = (over: Partial<NonNullable<ReportApplication['file']>> = {}) => ({
  id: 'f',
  organisationId: 'canara-kolar',
  path: 'scheme',
  schemeId: 'mudra',
  roundDays: [],
  receivedAt: day(5),
  decidedAt: null,
  status: 'received',
  rounds: 0,
  daysToDecision: null,
  loans: [],
  ...over,
});

describe('pilot numbers for one district and one lender', () => {
  const apps: ReportApplication[] = [
    app({ id: '1', lastActiveAt: day(2) }), // stopped at the questions long ago: dropped out
    app({ id: '2', stage: 'results', lastActiveAt: day(29) }), // still working
    app({ id: '3', stage: 'chosen', closed: true }), // closed at documents: dropped out
    app({ id: '4', stage: 'chosen', approved: true, file: file({ id: 'f4', decidedAt: day(15), status: 'loan_given', rounds: 1, roundDays: [3.5], daysToDecision: 10 }) }),
    app({ id: '5', stage: 'chosen', approved: true, segment: 'group_helper', file: file({ id: 'f5', decidedAt: day(9), status: 'rejected', daysToDecision: 4 }) }),
    app({ id: '6', stage: 'chosen', approved: true, file: file({ id: 'f6', organisationId: 'sbi-kolar' }) }), // another lender
    app({ id: '7', district: 'mysuru', stage: 'chosen', approved: true, file: file({ id: 'f7' }) }), // another district
  ];

  it('counts started, sent and completed files, and where people dropped out', () => {
    const r = pilotReport(apps, { district: 'kolar', organisationId: 'canara-kolar' }, '2026-12', now);
    expect(r).toMatchObject({ started: 6, sent: 2, completed: 2, approved: 1, rejected: 1 });
    expect(r.funnel.map((f) => f.reached)).toEqual([6, 5, 4, 3, 3, 2]);
    expect(r.dropOuts).toEqual([
      { step: 'interview', stoppedHere: 1, droppedOut: 1, stillWorking: 0 },
      { step: 'results', stoppedHere: 1, droppedOut: 0, stillWorking: 1 },
      { step: 'documents', stoppedHere: 1, droppedOut: 1, stillWorking: 0 },
      { step: 'review', stoppedHere: 0, droppedOut: 0, stillWorking: 0 },
    ]);
  });

  it('gives rounds and days per file for the partner only', () => {
    const r = pilotReport(apps, { district: 'kolar', organisationId: 'canara-kolar' }, null, now);
    expect(r.followingTheMoney).toMatchObject({ files: 2, decided: 2, averageRounds: 0.5, filesWithNoRounds: 1, averageDaysToDecision: 7 });
    expect(r.files.map((f) => f.fileId)).toEqual(['f4', 'f5']);
    expect(pilotReport(apps, { district: null, organisationId: null }, null, now).sent).toBe(4);
  });

  it('exports CSV with no personal details, ready for a spreadsheet', () => {
    const r = pilotReport(apps, { district: 'kolar', organisationId: 'canara-kolar' }, null, now);
    const lines = filesCsv(r).trim().split('\r\n');
    expect(lines[0]).toBe('file_id,district,path,scheme,applicant,status,received_on,decided_on,rounds,round_days,days_to_decision');
    expect(lines[1]).toBe('f4,kolar,scheme,mudra,person_self,loan_given,2026-12-05,2026-12-15,1,3.5,10');
    const summary = summaryCsv(r, { district: 'kolar', organisation: 'Canara Bank, Kolar' });
    expect(summary).toContain('lender,"Canara Bank, Kolar"');
    expect(summary).toContain('files completed (decision recorded),2');
    expect(summary).toContain('dropped out at: questions (no step for 14+ days),1');
  });

  it('never lets a cell run as a spreadsheet formula', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+91')).toBe("'+91");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell(-4.5)).toBe('-4.5');
    expect(csvCell(null)).toBe('');
  });
});
