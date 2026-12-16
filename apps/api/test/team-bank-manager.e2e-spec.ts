import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Pool } from 'pg';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { CURRENT_NOTICE_VERSION } from '../src/consent/notice.js';
import { DOCUMENT_READER, type DocumentReader, type ReadResult } from '../src/documents/reader/reader.js';
import { BANK_MANAGER, BankManagerService } from '../src/team/bank-manager/bank-manager.service.js';
import type { FilePack } from '../src/team/bank-manager/file-input.js';
import type { BankManager, ManagerResult } from '../src/team/bank-manager/manager.js';
import type { Detective, DetectiveResult } from '../src/team/income-detective/detective.js';
import type { EvidencePack } from '../src/team/income-detective/evidence.js';
import { DETECTIVE, TeamService } from '../src/team/team.service.js';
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

/** Stands in for the income detective: a short story, so the file has one. */
class FakeDetective implements Detective {
  run(pack: EvidencePack): Promise<DetectiveResult> {
    return Promise.resolve({
      story: { agent: 'income_detective', summary: { en: 'A tailor with steady UPI income.', local: 'ಸ್ಥಿರ UPI ಆದಾಯ.' }, points: [{ claim: { en: 'Paid every month', local: '…' }, evidence: ['summary'], strength: 'strong' }], concerns: [], cited: {} },
      questions: [],
      conversation: [{ role: 'user', content: `${pack.txns.length} txns` }],
    });
  }
}

/** Stands in for Claude: objects to the Udyam field, praises the income, and asks three questions. */
class FakeManager implements BankManager {
  packs: FilePack[] = [];
  run(pack: FilePack): Promise<ManagerResult> {
    this.packs.push(pack);
    const said = (en: string) => ({ en, local: `${en} (kn)` });
    return Promise.resolve({
      review: {
        agent: 'bank_manager',
        verdict: 'needs_work',
        summary: said('A practice review: close, but a branch would ask for the Udyam number.'),
        objections: [{ severity: 'would_ask', about: ['udyam.1'], why: said('No Udyam registration.'), fix: said('Register on Udyam. It is free.'), screen: 'udyam' }],
        strengths: [{ text: said('Steady income.'), about: ['income', 'income_story.1'] }],
        questions: [1, 2, 3].map((n) => ({ question: said(`Question ${n}?`), tip: said('Bring the quotation.') })),
      },
      conversation: [{ role: 'user', content: 'the file' }],
    });
  }
}

describe('The agent team: mock bank manager', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  let team: TeamService;
  let review: BankManagerService;
  const manager = new FakeManager();

  beforeAll(async () => {
    process.env.AGENT_MODE = 'scripted';
    // Runs are started by the test, not by a timer.
    process.env.TEAM_DEBOUNCE_MS = '600000';
    process.env.BANK_MANAGER_DEBOUNCE_MS = '600000';
    process.env.DOCUMENT_STORAGE_DIR = mkdtempSync(join(tmpdir(), 'saathi-bank-manager-'));
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    await ensureCatalogLive(pool);
    app = await startApp((b) =>
      b.overrideProvider(BANK_MANAGER).useValue(manager).overrideProvider(DETECTIVE).useValue(new FakeDetective()).overrideProvider(DOCUMENT_READER).useValue(new FakeReader()),
    );
    team = app.get(TeamService);
    review = app.get(BankManagerService);
  });
  afterAll(async () => {
    delete process.env.TEAM_DEBOUNCE_MS;
    delete process.env.BANK_MANAGER_DEBOUNCE_MS;
    await app.close();
    await pool.end();
  });

  async function applicant() {
    const api = client(app);
    const { cookie } = await signInWithPhone(app, undefined, 'kn');
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'kn', ai: true }, cookie).expect(200);
    await api.patch('/me', { name: TAILOR.applicantName }, cookie).expect(200);
    const started = await api.post('/applications', {}, cookie).expect(200);
    return { cookie, id: started.body.application.id as string };
  }

  /** A whole file: the interview, MUDRA chosen, every required document and a statement. leaveOut skips the last document, and returns its upload. */
  async function completeFile(id: string, cookie: string, leaveOut = false) {
    const api = client(app);
    await answerInterview(api, id, cookie, [
      ['business_stage', 'running'], ['activity_sector', 'services'], ['activity', 'Tailoring shop'], ['traditional_trade', 'tailor'], ['business_age_years', 8],
      ['district', 'kolar'], ['area', 'rural'], ['gender', 'female'], ['age', 35], ['social_category', 'general'], ['is_minority', 'false'],
      ['loan_amount', 50000], ['loan_purpose', 'machines'], ['loan_default', 'false'], ['govt_scheme_loan_5y', 'none'], ['govt_employee_family', 'false'],
      ['existing_loans', 'done'], ['heard_of_schemes', 'from a friend'], ['last_loan_attempt', 'none'],
    ]);
    await api.get(`/applications/${id}/results`, cookie).expect(200);
    await api.post(`/applications/${id}/choice`, { path: 'scheme', schemeId: 'mudra' }, cookie).expect(200);
    const docs = (await api.get(`/applications/${id}/documents`, cookie).expect(200)).body;
    let seed = 700;
    const uploads = (docs.checklist as { required: boolean; status: string; kinds: { kind: string }[] }[])
      .filter((item) => item.required && item.status === 'missing')
      .map((item) => {
        const kind = item.kinds[0].kind;
        const label = kind === 'aadhaar' ? { kind, name: TAILOR.applicantName, aadhaar: coveredAadhaar(testAadhaar('34567890124')) } : { kind, name: TAILOR.applicantName };
        const png = testPng(800, 600, label, seed++);
        return () => post(`/applications/${id}/documents`, cookie).field('kind', kind).field('masked', kind === 'aadhaar' ? 'true' : 'false').attach('file', png, 'photo.png').expect(201);
      });
    const last = leaveOut ? uploads.pop() : undefined;
    for (const upload of uploads) await upload();
    await post(`/applications/${id}/income/documents`, cookie).field('kind', 'statement').attach('file', canaraCsv(tailorFixture()), 'canara.csv').expect(201);
    return last;
  }

  const post = (path: string, cookie: string) => request(app.getHttpServer() as App).post(path).set('Origin', WEB).set('Sec-Fetch-Site', 'same-origin').set('Cookie', cookie);
  const view = async (id: string, cookie: string) => (await client(app).get(`/applications/${id}/team/bank-manager`, cookie).expect(200)).body;

  /** Waits for the run that "review now" started by itself. */
  async function settled(id: string, cookie: string) {
    for (let i = 0; i < 50; i++) {
      const body = await view(id, cookie);
      if (body.status === 'done' || body.status === 'failed') return body;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error('the bank manager did not finish');
  }

  it('waits for the income story, reviews the whole file with cited fields, never changes it, and stops after sending', async () => {
    const api = client(app);
    const { cookie, id } = await applicant();
    // No file before a scheme or loan is chosen.
    expect(await view(id, cookie)).toMatchObject({ status: 'none', report: null });

    await completeFile(id, cookie);
    // The income detective is still to write: the review waits for its story.
    expect(await view(id, cookie)).toMatchObject({ status: 'waiting', waitingForStory: true, report: null });
    expect(await review.runReview(id)).toBe('skipped');
    expect(manager.packs).toHaveLength(0);

    expect(await team.runDetective(id)).toBe('ran');
    expect(await view(id, cookie)).toMatchObject({ status: 'waiting', waitingForStory: false });
    const before = (await api.get(`/applications/${id}/file`, cookie).expect(200)).body;

    expect(await review.runReview(id)).toBe('ran');
    // Nothing changed: no second run.
    expect(await review.runReview(id)).toBe('skipped');

    // It read the file exactly as she would approve it: every section, the income story included, in English, refs on every line.
    const pack = manager.packs.at(-1)!;
    expect(pack.language).toBe('kn');
    expect(pack.missing).toEqual([]);
    expect(JSON.stringify(pack)).not.toContain(TAILOR.applicantName);
    expect(pack.sections.map((s) => s.id)).toEqual(before.sections.map((s: { id: string }) => s.id));
    expect(pack.sections.map((s) => s.id)).toEqual(expect.arrayContaining(['loan', 'loans', 'income', 'income_story', 'documents', 'udyam']));
    expect(pack.sections.find((s) => s.id === 'income_story')!.fields[0]).toMatchObject({ ref: 'income_story.1', value: 'A tailor with steady UPI income.' });
    expect(pack.sections.find((s) => s.id === 'loan')!.fields[0]).toMatchObject({ ref: 'loan.1', label: 'Amount', value: '₹50,000' });

    const done = await view(id, cookie);
    expect(done).toMatchObject({ status: 'done', current: true, waitingForStory: false, waitingForDocuments: false, error: null });
    expect(done).not.toHaveProperty('conversation');
    expect(done.report).toMatchObject({ agent: 'bank_manager', language: 'kn', verdict: 'needs_work' });
    expect(done.report.objections[0]).toMatchObject({ severity: 'would_ask', screen: 'udyam', about: ['udyam.1'] });
    expect(done.report.questions).toHaveLength(3);
    // What each cited ref is, as the file shows it.
    expect(done.report.cited['udyam.1']).toMatchObject({ section: { en: 'Udyam registration' }, field: { en: 'Udyam number' } });
    expect(done.report.cited.income).toMatchObject({ section: { en: 'Income' }, field: null });
    expect(done.report.cited['income_story.1'].section.en).toBe('How the business earns');

    // Advice only: the file is the same, and she can still approve it.
    const after = (await api.get(`/applications/${id}/file`, cookie).expect(200)).body;
    expect(after.digest).toBe(before.digest);
    expect(after.canApprove).toBe(true);

    // She changes the file: the old review stays on screen, marked out of date, and a new one is due.
    await api.put(`/applications/${id}/udyam`, { status: 'not_registered' }, cookie).expect(200);
    expect(await view(id, cookie)).toMatchObject({ status: 'waiting', current: false, report: { verdict: 'needs_work' } });
    const changed = (await api.get(`/applications/${id}/file`, cookie).expect(200)).body;
    await api.post(`/applications/${id}/file/approve`, { digest: changed.digest }, cookie).expect(200);

    // Once sent, it never runs again.
    await api.post(`/applications/${id}/file/send`, {}, cookie).expect(200);
    expect(await view(id, cookie)).toMatchObject({ status: 'sent' });
    expect(await review.runReview(id)).toBe('skipped');
    await api.post(`/applications/${id}/team/bank-manager/rerun`, {}, cookie).expect(409);
    expect(manager.packs).toHaveLength(1);

    const { rows } = await pool.query("SELECT action, details FROM audit_events WHERE action LIKE 'team.%' AND details->>'agent' = 'bank_manager' AND details->>'applicationId' = $1", [id]);
    expect(rows).toEqual([{ action: 'team.ran', details: expect.objectContaining({ verdict: 'needs_work', objections: 1, questions: 3 }) }]);
  });

  it('waits until every needed document is in', async () => {
    const api = client(app);
    const { cookie, id } = await applicant();
    const lastDocument = (await completeFile(id, cookie, true))!;
    expect(await team.runDetective(id)).toBe('ran');
    expect((await api.get(`/applications/${id}/file`, cookie).expect(200)).body.missing).toHaveLength(1);
    const runs = manager.packs.length;

    // A document is missing: no review, and "review now" doesn't start one.
    expect(await view(id, cookie)).toMatchObject({ status: 'waiting', waitingForDocuments: true, waitingForStory: false, report: null });
    expect(await review.runReview(id)).toBe('skipped');
    await api.post(`/applications/${id}/team/bank-manager/rerun`, {}, cookie).expect(200);
    await new Promise((r) => setTimeout(r, 100));
    expect(manager.packs).toHaveLength(runs);

    // The last one is in: now it reviews.
    await lastDocument();
    expect(await view(id, cookie)).toMatchObject({ status: 'waiting', waitingForDocuments: false });
    expect(await review.runReview(id)).toBe('ran');
    expect(manager.packs).toHaveLength(runs + 1);
    expect(manager.packs.at(-1)!.missing).toEqual([]);
  });

  it('a failed run is kept, and "review now" tries again without waiting', async () => {
    const { cookie, id } = await applicant();
    await completeFile(id, cookie);
    expect(await team.runDetective(id)).toBe('ran');
    const run = vi.spyOn(manager, 'run').mockRejectedValueOnce(new Error('overloaded'));
    expect(await review.runReview(id)).toBe('failed');
    expect(await view(id, cookie)).toMatchObject({ status: 'failed', error: 'Error' });
    run.mockRestore();
    await client(app).post(`/applications/${id}/team/bank-manager/rerun`, {}, cookie).expect(200);
    expect((await settled(id, cookie)).status).toBe('done');
  });

  it('is only for the owner, with the notice agreed', async () => {
    const api = client(app);
    const { cookie, id } = await applicant();
    const other = await applicant();
    await api.get(`/applications/${id}/team/bank-manager`, other.cookie).expect(404);
    await api.post(`/applications/${id}/team/bank-manager/rerun`, {}, other.cookie).expect(404);
    await api.post('/consent/withdraw', {}, cookie).expect(200);
    await api.get(`/applications/${id}/team/bank-manager`, cookie).expect(403);
  });
});
