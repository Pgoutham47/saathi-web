import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Pool } from 'pg';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { CURRENT_NOTICE_VERSION } from '../src/consent/notice.js';
import { DOCUMENT_READER, type DocumentReader, type ReadResult } from '../src/documents/reader/reader.js';
import { ESCAPE_PLANNER, EscapeService } from '../src/team/moneylender-escape/escape.service.js';
import type { EscapeBrief, Planner, PlannerResult } from '../src/team/moneylender-escape/planner.js';
import { client, signInWithPhone, startApp, WEB } from './support/app.js';
import { coveredAadhaar, readTestLabel, testAadhaar, testPng } from './support/documents.js';
import { canaraCsv, tailorFixture, TAILOR } from './support/income-fixtures.js';
import { answerInterview } from './support/interview.js';
import { ensureCatalogLive } from './support/staff.js';

/** Stands in for Claude reading document photos: "reads" what the test wrote into the PNG. */
class FakeReader implements DocumentReader {
  readonly mode = 'claude' as const;
  read(file: Buffer): Promise<ReadResult> {
    const label = readTestLabel(file);
    if (!label) return Promise.resolve({ readable: false, kind: 'unknown' });
    return Promise.resolve({ readable: true, kind: label.kind as ReadResult['kind'], name: label.name, aadhaarNumber: label.aadhaar });
  }
}

/** Stands in for Claude: a two-step plan about the first costly loan, and one question until it is answered. */
class FakePlanner implements Planner {
  briefs: EscapeBrief[] = [];
  run(brief: EscapeBrief): Promise<PlannerResult> {
    this.briefs.push(brief);
    const loan = brief.numbers.loans.find((l) => l.costly)!;
    return Promise.resolve({
      plan: {
        summary: { en: 'The moneylender loan costs much more than a bank loan would.', local: 'ಬಡ್ಡಿ ಸಾಲ ತುಂಬಾ ದುಬಾರಿ.' },
        steps: [
          { text: { en: 'Use the new loan for stock only.', local: 'ಹೊಸ ಸಾಲ ಸರಕಿಗೆ ಮಾತ್ರ.' }, loans: [] },
          { text: { en: 'Repay the moneylender from your sales each month.', local: 'ಮಾರಾಟದ ಹಣದಿಂದ ತೀರಿಸಿ.' }, loans: [loan.ref] },
        ],
        risks: [{ text: { en: 'Get your gold back when you finish.', local: 'ಚಿನ್ನ ವಾಪಸ್ ಪಡೆಯಿರಿ.' }, loans: [loan.ref] }],
      },
      questions: brief.answers.length ? [] : [{ question: { en: 'Does the moneylender hold your gold?', local: 'ಚಿನ್ನ ಅವರ ಬಳಿ ಇದೆಯೇ?' }, about: [loan.ref] }],
      conversation: [{ role: 'user', content: 'briefing' }],
    });
  }
}

describe('The agent team: moneylender escape', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  let escape: EscapeService;
  const planner = new FakePlanner();

  beforeAll(async () => {
    process.env.AGENT_MODE = 'scripted';
    // Runs are started by the test, not by a timer.
    process.env.TEAM_DEBOUNCE_MS = '600000';
    process.env.DOCUMENT_STORAGE_DIR = mkdtempSync(join(tmpdir(), 'saathi-escape-'));
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    await ensureCatalogLive(pool);
    app = await startApp((b) => b.overrideProvider(ESCAPE_PLANNER).useValue(planner).overrideProvider(DOCUMENT_READER).useValue(new FakeReader()));
    escape = app.get(EscapeService);
  });
  afterAll(async () => {
    delete process.env.TEAM_DEBOUNCE_MS;
    await app.close();
    await pool.end();
  });
  afterEach(() => vi.restoreAllMocks());

  const path = (id: string) => `/applications/${id}/team/moneylender-escape`;

  /** An applicant; with `interview`, one who finished it: ₹1,00,000 for stock. */
  async function applicant(interview = false) {
    const api = client(app);
    const { cookie } = await signInWithPhone(app, undefined, 'kn');
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'kn', ai: true }, cookie).expect(200);
    await api.patch('/me', { name: TAILOR.applicantName }, cookie).expect(200);
    const id = (await api.post('/applications', {}, cookie).expect(200)).body.application.id as string;
    if (!interview) return { cookie, id };
    await answerInterview(api, id, cookie, [
      ['business_stage', 'running'], ['activity_sector', 'services'], ['activity', 'Tailoring shop'], ['traditional_trade', 'tailor'], ['business_age_years', 8],
      ['district', 'kolar'], ['area', 'rural'], ['gender', 'female'], ['age', 35], ['social_category', 'general'], ['is_minority', 'false'],
      ['loan_amount', 100000], ['loan_purpose', 'stock'], ['loan_default', 'false'], ['govt_scheme_loan_5y', 'none'], ['govt_employee_family', 'false'],
      ['existing_loans', 'done'], ['heard_of_schemes', 'from a friend'], ['last_loan_attempt', 'none'],
    ]);
    await api.get(`/applications/${id}/results`, cookie).expect(200);
    return { cookie, id };
  }

  /** Waits for the run that answering or "run again" started by itself. */
  async function settled(id: string, cookie: string) {
    for (let i = 0; i < 50; i++) {
      const body = (await client(app).get(path(id), cookie).expect(200)).body;
      if (body.status === 'done' || body.status === 'failed') return body;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error('the planner did not finish');
  }

  function upload(id: string, cookie: string, file: Buffer, fileName: string, fields: Record<string, string>) {
    let req = request(app.getHttpServer() as App).post(`/applications/${id}/income/documents`).set('Origin', WEB).set('Sec-Fetch-Site', 'same-origin').set('Cookie', cookie);
    for (const [k, v] of Object.entries(fields)) req = req.field(k, v);
    return req.attach('file', file, fileName);
  }

  it('shows nothing without a costly loan, then plans when one is added, and again when income and answers change', async () => {
    const api = client(app);
    const { cookie, id } = await applicant(true);
    expect((await api.get(path(id), cookie).expect(200)).body).toMatchObject({ status: 'none', numbers: null, report: null });

    // An SHG loan at 1% a month is no dearer than the new loan: still nothing to plan.
    const schedule = vi.spyOn(escape, 'schedule');
    await api.post(`/applications/${id}/loans`, { lenderType: 'shg', amount: 20000, ratePercent: 1, ratePeriod: 'month' }, cookie).expect(201);
    expect(schedule).toHaveBeenCalledWith(id);
    expect((await api.get(path(id), cookie).expect(200)).body.status).toBe('none');
    expect(await escape.runPlanner(id)).toBe('skipped');
    expect(planner.briefs).toHaveLength(0);

    await api.post(`/applications/${id}/loans`, { lenderType: 'moneylender', amount: 50000, ratePercent: 3, ratePeriod: 'month' }, cookie).expect(201);
    const waiting = (await api.get(path(id), cookie).expect(200)).body;
    expect(waiting.status).toBe('waiting');
    // The numbers come from fixed code, before any plan.
    expect(waiting.numbers.costly).toEqual({ amount: 50000, yearlyCostNow: 18000, yearlyCostNew: 6000, savingPerYear: 12000, savingPerMonth: 1000 });
    expect(waiting.numbers.newLoan).toEqual({ amount: 100000, instalment: 3322 });
    expect(waiting.numbers.carry).toBe('unknown');

    expect(await escape.runPlanner(id)).toBe('ran');
    expect(await escape.runPlanner(id)).toBe('skipped');
    const brief = planner.briefs.at(-1)!;
    expect(brief).toMatchObject({ language: 'kn', loanPurpose: 'stock', path: null, answers: [] });
    expect(JSON.stringify(brief)).not.toContain(TAILOR.applicantName);

    const done = (await api.get(path(id), cookie).expect(200)).body;
    expect(done.status).toBe('done');
    expect(done.report).toMatchObject({ agent: 'moneylender_escape', language: 'kn', summary: { en: 'The moneylender loan costs much more than a bank loan would.' } });
    expect(done.report.steps).toHaveLength(2);
    expect(done.report.numbers.costly.savingPerYear).toBe(12000);
    expect(done.questions).toEqual([expect.objectContaining({ id: 'a1', answer: null, about: ['l2'] })]);
    expect(done).not.toHaveProperty('conversation');

    // Income proof and monthly spending: the plan now says whether the safe instalment carries the new loan.
    schedule.mockClear();
    await upload(id, cookie, canaraCsv(tailorFixture()), 'canara.csv', { kind: 'statement' }).expect(201);
    await api.post(`/applications/${id}/income/expenses`, { amount: 15000 }, cookie).expect(200);
    expect(schedule).toHaveBeenCalledWith(id);
    expect((await api.get(path(id), cookie).expect(200)).body.status).toBe('waiting');
    expect(await escape.runPlanner(id)).toBe('ran');
    const withIncome = planner.briefs.at(-1)!;
    expect(withIncome.numbers.safeInstalment).not.toBeNull();
    expect(withIncome.weakestMonth).not.toBeNull();
    expect(['yes', 'no']).toContain(withIncome.numbers.carry);

    // The choice changes it too.
    schedule.mockClear();
    await api.post(`/applications/${id}/choice`, { path: 'scheme', schemeId: 'mudra' }, cookie).expect(200);
    expect(schedule).toHaveBeenCalledWith(id);
    expect(await escape.runPlanner(id)).toBe('ran');
    expect(planner.briefs.at(-1)).toMatchObject({ path: 'scheme', schemeId: 'mudra' });

    // The owner answers; the planner looks again with the answer and asks nothing more.
    const open = (await api.get(path(id), cookie).expect(200)).body.questions as { id: string; answer: string | null }[];
    expect(open).toHaveLength(1);
    const qid = open[0].id;
    const answered = (await api.post(`${path(id)}/questions/${qid}`, { answer: 'Yes, two bangles' }, cookie).expect(200)).body;
    expect(['waiting', 'running', 'done']).toContain(answered.status);
    const after = await settled(id, cookie);
    expect(planner.briefs.at(-1)!.answers).toEqual([{ id: qid, question: 'Does the moneylender hold your gold?', answer: 'Yes, two bangles' }]);
    expect(after.questions).toEqual([expect.objectContaining({ id: qid, answer: 'Yes, two bangles' })]);

    const { rows } = await pool.query("SELECT action, details->>'agent' AS agent FROM audit_events WHERE action LIKE 'team.%' AND details->>'applicationId' = $1 ORDER BY id", [id]);
    expect(rows.map((r) => r.action)).toEqual(['team.ran', 'team.ran', 'team.ran', 'team.answered', 'team.ran']);
    expect(rows.every((r) => r.agent === 'moneylender_escape')).toBe(true);
  });

  it('a failed run is kept, and running again tries again', async () => {
    const api = client(app);
    const { cookie, id } = await applicant();
    await api.post(`/applications/${id}/loans`, { lenderType: 'moneylender', amount: 30000, ratePercent: 5, ratePeriod: 'month' }, cookie).expect(201);
    vi.spyOn(planner, 'run').mockRejectedValueOnce(new Error('overloaded'));
    expect(await escape.runPlanner(id)).toBe('failed');
    expect((await api.get(path(id), cookie).expect(200)).body).toMatchObject({ status: 'failed', error: 'Error' });
    await api.post(`${path(id)}/rerun`, {}, cookie).expect(200);
    expect((await settled(id, cookie)).status).toBe('done');
  });

  it('flags a loan asked for to repay a costly loan', async () => {
    const api = client(app);
    const { cookie, id } = await applicant();
    await api.post(`/applications/${id}/answer`, { fact: 'loan_purpose', value: 'repay_costly_loan' }, cookie).expect(200);
    await api.post(`/applications/${id}/loans`, { lenderType: 'moneylender', amount: 30000, ratePercent: 5, ratePeriod: 'month' }, cookie).expect(201);
    expect(await escape.runPlanner(id)).toBe('ran');
    expect(planner.briefs.at(-1)!.numbers.purposeIsRepay).toBe(true);
  });

  it('is only for the owner, with the notice agreed', async () => {
    const api = client(app);
    const { cookie, id } = await applicant();
    const other = await applicant();
    await api.get(path(id), other.cookie).expect(404);
    await api.post(`${path(id)}/questions/a1`, { answer: 'x' }, other.cookie).expect(404);
    await api.post(`${path(id)}/questions/x1`, { answer: 'x' }, cookie).expect(400);
    await api.post('/consent/withdraw', {}, cookie).expect(200);
    await api.get(path(id), cookie).expect(403);
  });

  it('stops once the file is sent, and keeps the last plan', async () => {
    const api = client(app);
    const { cookie, id } = await applicant(true);
    await api.post(`/applications/${id}/loans`, { lenderType: 'moneylender', amount: 50000, ratePercent: 3, ratePeriod: 'month' }, cookie).expect(201);
    await api.post(`/applications/${id}/choice`, { path: 'scheme', schemeId: 'mudra' }, cookie).expect(200);
    expect(await escape.runPlanner(id)).toBe('ran');

    const docs = (await api.get(`/applications/${id}/documents`, cookie).expect(200)).body;
    let seed = 700;
    for (const item of docs.checklist as { required: boolean; status: string; kinds: { kind: string }[] }[]) {
      if (!item.required || item.status !== 'missing') continue;
      const kind = item.kinds[0].kind;
      const label = kind === 'aadhaar' ? { kind, name: TAILOR.applicantName, aadhaar: coveredAadhaar(testAadhaar('34567890125')) } : { kind, name: TAILOR.applicantName };
      await request(app.getHttpServer() as App).post(`/applications/${id}/documents`).set('Origin', WEB).set('Sec-Fetch-Site', 'same-origin').set('Cookie', cookie)
        .field('kind', kind).field('masked', kind === 'aadhaar' ? 'true' : 'false').attach('file', testPng(800, 600, label, seed++), 'photo.png').expect(201);
    }
    await upload(id, cookie, canaraCsv(tailorFixture()), 'canara.csv', { kind: 'statement' }).expect(201);
    const file = (await api.get(`/applications/${id}/file`, cookie).expect(200)).body;
    expect(file.missing).toEqual([]);
    // The plan is not part of the bank's file.
    expect(JSON.stringify(file)).not.toContain('moneylender loan costs much more');
    await api.post(`/applications/${id}/file/approve`, { digest: file.digest }, cookie).expect(200);
    await api.post(`/applications/${id}/file/send`, {}, cookie).expect(200);

    // The income changed (a new statement) but the file went: no new run, the last plan stays.
    expect(await escape.runPlanner(id)).toBe('skipped');
    const view = (await api.get(path(id), cookie).expect(200)).body;
    expect(view.status).toBe('done');
    expect(view.report.summary.en).toBe('The moneylender loan costs much more than a bank loan would.');
    await api.post(`${path(id)}/rerun`, {}, cookie).expect(409);
    await api.post(`${path(id)}/questions/a1`, { answer: 'changed' }, cookie).expect(409);
  });
});
