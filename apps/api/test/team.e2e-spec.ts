import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Pool } from 'pg';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { CURRENT_NOTICE_VERSION } from '../src/consent/notice.js';
import { DOCUMENT_READER, type DocumentReader, type ReadResult } from '../src/documents/reader/reader.js';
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

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

/** Stands in for Claude: cites the first counted credit and the photo, and asks one question until it is answered. */
class FakeDetective implements Detective {
  packs: EvidencePack[] = [];
  photos: (Buffer | null)[] = [];
  async run(pack: EvidencePack, photo: (id: string) => Promise<{ data: Buffer; mimeType: string } | null>): Promise<DetectiveResult> {
    this.packs.push(pack);
    const credit = pack.txns.find((t) => t.direction === 'in' && t.notIncome === null)!;
    if (pack.photos[0]) this.photos.push((await photo(pack.photos[0].id))?.data ?? null);
    return {
      story: {
        agent: 'income_detective',
        summary: { en: 'A tailor with steady UPI income.', local: 'ಸ್ಥಿರ UPI ಆದಾಯ.' },
        points: [{ claim: { en: 'Paid by customers every month', local: '…' }, evidence: ['summary', credit.id, ...(pack.photos[0] ? [pack.photos[0].id] : [])], strength: 'strong' }],
        concerns: [],
        cited: {},
      },
      questions: pack.answers.length ? [] : [{ question: { en: 'Who sent the largest credit?', local: '…' }, about: [credit.id] }],
      conversation: [{ role: 'user', content: 'briefing' }],
    };
  }
}

describe('The agent team: income detective', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  let team: TeamService;
  const detective = new FakeDetective();

  beforeAll(async () => {
    process.env.AGENT_MODE = 'scripted';
    // Runs are started by the test, not by a timer.
    process.env.TEAM_DEBOUNCE_MS = '600000';
    process.env.DOCUMENT_STORAGE_DIR = mkdtempSync(join(tmpdir(), 'saathi-team-'));
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    await ensureCatalogLive(pool);
    app = await startApp((b) => b.overrideProvider(DETECTIVE).useValue(detective).overrideProvider(DOCUMENT_READER).useValue(new FakeReader()));
    team = app.get(TeamService);
  });
  afterAll(async () => {
    delete process.env.TEAM_DEBOUNCE_MS;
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

  /** Waits for the run that answering or "run again" started by itself. */
  async function settled(id: string, cookie: string) {
    for (let i = 0; i < 50; i++) {
      const body = (await client(app).get(`/applications/${id}/team`, cookie).expect(200)).body;
      if (body.status === 'done' || body.status === 'failed') return body;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error('the detective did not finish');
  }

  function upload(id: string, cookie: string, file: Buffer, fileName: string, fields: Record<string, string>) {
    let req = request(app.getHttpServer() as App).post(`/applications/${id}/income/documents`).set('Origin', WEB).set('Sec-Fetch-Site', 'same-origin').set('Cookie', cookie);
    for (const [k, v] of Object.entries(fields)) req = req.field(k, v);
    return req.attach('file', file, fileName);
  }

  it('sends nothing to the AI until the owner says yes, and stops again when they say no', async () => {
    const api = client(app);
    const { cookie } = await signInWithPhone(app, undefined, 'kn');
    // Agreeing to the notice alone is not a yes to AI.
    expect((await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'kn' }, cookie).expect(200)).body.ai).toBe(false);
    expect((await api.get('/consent/ai', cookie).expect(200)).body).toMatchObject({ allowed: false });
    const id = (await api.post('/applications', {}, cookie).expect(200)).body.application.id as string;
    await upload(id, cookie, canaraCsv(tailorFixture()), 'canara.csv', { kind: 'statement' }).expect(201);
    const before = detective.packs.length;

    expect((await api.get(`/applications/${id}/team`, cookie).expect(200)).body).toMatchObject({ status: 'off', aiOff: true, report: null });
    expect(await team.runDetective(id)).toBe('skipped');
    expect(detective.packs.length).toBe(before);

    await api.put('/consent/ai', { allow: true }, cookie).expect(200);
    expect((await api.get(`/applications/${id}/team`, cookie).expect(200)).body).toMatchObject({ status: 'waiting', aiOff: false });
    expect(await team.runDetective(id)).toBe('ran');
    expect(detective.packs.length).toBe(before + 1);

    expect((await api.put('/consent/ai', { allow: false }, cookie).expect(200)).body.allowed).toBe(false);
    // The last report is hidden too: the screen only says AI is off.
    expect((await api.get(`/applications/${id}/team`, cookie).expect(200)).body).toMatchObject({ status: 'off', aiOff: true, report: null, questions: [] });

    // Withdrawing consent also ends the yes to AI; agreeing again starts with AI off.
    await api.put('/consent/ai', { allow: true }, cookie).expect(200);
    await api.post('/consent/withdraw', {}, cookie).expect(200);
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'kn' }, cookie).expect(200);
    expect((await api.get('/consent/ai', cookie).expect(200)).body.allowed).toBe(false);
  });

  it('reads the proof, writes a story with its evidence, asks, and looks again after the answer', async () => {
    const api = client(app);
    const { cookie, id } = await applicant();
    expect((await api.get(`/applications/${id}/team`, cookie).expect(200)).body).toMatchObject({ status: 'none', report: null });

    await upload(id, cookie, canaraCsv(tailorFixture()), 'canara.csv', { kind: 'statement' }).expect(201);
    await upload(id, cookie, PNG, 'book.png', { kind: 'photo', photoKind: 'shg_book' }).expect(201);
    expect((await api.get(`/applications/${id}/team`, cookie).expect(200)).body.status).toBe('waiting');

    expect(await team.runDetective(id)).toBe('ran');
    // Nothing changed: no second run.
    expect(await team.runDetective(id)).toBe('skipped');
    expect(detective.photos.at(-1)).toEqual(PNG);
    const pack = detective.packs.at(-1)!;
    expect(pack.language).toBe('kn');
    expect(JSON.stringify(pack)).not.toContain(TAILOR.holder);

    const view = (await api.get(`/applications/${id}/team`, cookie).expect(200)).body;
    expect(view.status).toBe('done');
    expect(view.report.summary.en).toBe('A tailor with steady UPI income.');
    const [summaryId, txnId, photoId] = view.report.points[0].evidence;
    expect(view.report.cited[summaryId]).toEqual({ kind: 'summary' });
    expect(view.report.cited[txnId]).toMatchObject({ kind: 'txn', direction: 'in', counted: true });
    expect(view.report.cited[photoId]).toMatchObject({ kind: 'photo', photoKind: 'shg_book' });
    expect(view.questions).toEqual([expect.objectContaining({ id: 'a1', answer: null, about: [txnId] })]);
    expect(view).not.toHaveProperty('conversation');

    const answered = (await api.post(`/applications/${id}/team/questions/a1`, { answer: 'Wedding order, paid in advance' }, cookie).expect(200)).body;
    expect(answered.questions[0]).toMatchObject({ answer: 'Wedding order, paid in advance' });
    expect(['waiting', 'running']).toContain(answered.status);
    const after = await settled(id, cookie);
    expect(detective.packs.at(-1)!.answers).toEqual([{ id: 'a1', question: 'Who sent the largest credit?', answer: 'Wedding order, paid in advance' }]);
    expect(after.questions).toHaveLength(1);
    expect(after.status).toBe('done');

    const { rows } = await pool.query("SELECT action FROM audit_events WHERE action LIKE 'team.%' AND details->>'applicationId' = $1 ORDER BY id", [id]);
    expect(rows.map((r) => r.action)).toEqual(['team.ran', 'team.answered', 'team.ran']);
  });

  it('a failed run is kept, and running again tries again', async () => {
    const api = client(app);
    const { cookie, id } = await applicant();
    await upload(id, cookie, canaraCsv(tailorFixture()), 'canara.csv', { kind: 'statement' }).expect(201);
    const run = vi.spyOn(detective, 'run').mockRejectedValueOnce(new Error('overloaded'));
    expect(await team.runDetective(id)).toBe('failed');
    expect((await api.get(`/applications/${id}/team`, cookie).expect(200)).body).toMatchObject({ status: 'failed', error: 'Error' });
    run.mockRestore();
    await api.post(`/applications/${id}/team/rerun`, {}, cookie).expect(200);
    expect((await settled(id, cookie)).status).toBe('done');
  });

  it('is only for the owner, with the notice agreed', async () => {
    const api = client(app);
    const { cookie, id } = await applicant();
    const other = await applicant();
    await api.get(`/applications/${id}/team`, other.cookie).expect(404);
    await api.post(`/applications/${id}/team/questions/a1`, { answer: 'x' }, other.cookie).expect(404);
    await api.post(`/applications/${id}/team/questions/x1`, { answer: 'x' }, cookie).expect(400);
    await api.post('/consent/withdraw', {}, cookie).expect(200);
    await api.get(`/applications/${id}/team`, cookie).expect(403);
  });

  it('the finished story goes into the file she approves and sends, and can’t change after', async () => {
    const api = client(app);
    const { cookie, id } = await applicant();
    await answerInterview(api, id, cookie, [
      ['business_stage', 'running'], ['activity_sector', 'services'], ['activity', 'Tailoring shop'], ['traditional_trade', 'tailor'], ['business_age_years', 8],
      ['district', 'kolar'], ['area', 'rural'], ['gender', 'female'], ['age', 35], ['social_category', 'general'], ['is_minority', 'false'],
      ['loan_amount', 50000], ['loan_purpose', 'machines'], ['loan_default', 'false'], ['govt_scheme_loan_5y', 'none'], ['govt_employee_family', 'false'],
      ['existing_loans', 'done'], ['heard_of_schemes', 'from a friend'], ['last_loan_attempt', 'none'],
    ]);
    await api.get(`/applications/${id}/results`, cookie).expect(200);
    await api.post(`/applications/${id}/choice`, { path: 'scheme', schemeId: 'mudra' }, cookie).expect(200);
    const docs = (await api.get(`/applications/${id}/documents`, cookie).expect(200)).body;
    let seed = 500;
    for (const item of docs.checklist as { required: boolean; status: string; kinds: { kind: string }[] }[]) {
      if (!item.required || item.status !== 'missing') continue;
      const kind = item.kinds[0].kind;
      const label = kind === 'aadhaar' ? { kind, name: TAILOR.applicantName, aadhaar: coveredAadhaar(testAadhaar('34567890124')) } : { kind, name: TAILOR.applicantName };
      await request(app.getHttpServer() as App).post(`/applications/${id}/documents`).set('Origin', WEB).set('Sec-Fetch-Site', 'same-origin').set('Cookie', cookie)
        .field('kind', kind).field('masked', kind === 'aadhaar' ? 'true' : 'false').attach('file', testPng(800, 600, label, seed++), 'photo.png').expect(201);
    }
    await upload(id, cookie, canaraCsv(tailorFixture()), 'canara.csv', { kind: 'statement' }).expect(201);

    // The detective hasn't written yet: the file says so, and has no story.
    const before = (await api.get(`/applications/${id}/file`, cookie).expect(200)).body;
    expect(before.missing).toEqual([]);
    expect(before.storyWorking).toBe(true);
    expect(before.sections.map((x: { id: string }) => x.id)).not.toContain('income_story');

    // It finishes, and she answers its question: the story is in the file, so her earlier yes no longer counts.
    expect(await team.runDetective(id)).toBe('ran');
    await api.post(`/applications/${id}/team/questions/a1`, { answer: 'A school, for uniforms' }, cookie).expect(200);
    await settled(id, cookie);
    const file = (await api.get(`/applications/${id}/file`, cookie).expect(200)).body;
    expect(file.storyWorking).toBe(false);
    const story = file.sections.find((x: { id: string }) => x.id === 'income_story');
    expect(story.fields[0].value).toMatchObject({ en: 'A tailor with steady UPI income.', kn: 'ಸ್ಥಿರ UPI ಆದಾಯ.' });
    expect(story.fields.some((f: { value: { en: string } }) => f.value.en === "Owner's answer: A school, for uniforms")).toBe(true);
    expect(file.digest).not.toBe(before.digest);
    await api.post(`/applications/${id}/file/approve`, { digest: before.digest }, cookie).expect(409);
    await api.post(`/applications/${id}/file/approve`, { digest: file.digest }, cookie).expect(200);

    // What she approved is what goes: the snapshot carries the story, with its proof.
    const { rows } = await pool.query("select snapshot->'data'->'incomeStory' as story from application_approvals where application_id = $1", [id]);
    expect(rows[0].story.points[0].proof[0]).toBe("Saathi's income summary");
    expect(rows[0].story.points[0].proof[1]).toMatch(/^\d{4}-\d{2}-\d{2} · ₹[\d,]+ received/);
    expect(rows[0].story.answers).toEqual([{ question: { en: 'Who sent the largest credit?', local: '…' }, answer: 'A school, for uniforms' }]);

    // Once sent, the story can't be changed or run again.
    await api.post(`/applications/${id}/file/send`, {}, cookie).expect(200);
    await api.post(`/applications/${id}/team/rerun`, {}, cookie).expect(409);
    await api.post(`/applications/${id}/team/questions/a1`, { answer: 'changed' }, cookie).expect(409);
    expect(await team.runDetective(id)).toBe('skipped');
  });
});
