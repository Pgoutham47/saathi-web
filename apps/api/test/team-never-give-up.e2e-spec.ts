import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { PasswordHasher } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Pool } from 'pg';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { CURRENT_NOTICE_VERSION } from '../src/consent/notice.js';
import { DOCUMENT_READER, type DocumentReader, type ReadResult } from '../src/documents/reader/reader.js';
import type { Coach, CoachResult } from '../src/team/never-give-up/coach.js';
import { NEVER_GIVE_UP, NeverGiveUpService } from '../src/team/never-give-up/never-give-up.service.js';
import type { Situation } from '../src/team/never-give-up/situation.js';
import { client, sessionCookie, signInWithPhone, startApp, WEB } from './support/app.js';
import { coveredAadhaar, readTestLabel, testAadhaar, testPng } from './support/documents.js';
import { canaraCsv, tailorFixture } from './support/income-fixtures.js';
import { answerInterview } from './support/interview.js';
import { ensureCatalogLive, signInAdmin } from './support/staff.js';

/** Stands in for Claude reading document photos: "reads" what the test wrote into the PNG. */
class FakeReader implements DocumentReader {
  readonly mode = 'claude' as const;
  read(file: Buffer): Promise<ReadResult> {
    const label = readTestLabel(file);
    if (!label) return Promise.resolve({ readable: false, kind: 'unknown' });
    return Promise.resolve({ readable: true, kind: label.kind as ReadResult['kind'], name: label.name, aadhaarNumber: label.aadhaar });
  }
}

const said = (en: string) => ({ en, local: `${en} (kn)` });

/** Stands in for Claude: explains each open request, or the rejection, and asks one question until it is answered. */
class FakeCoach implements Coach {
  situations: Situation[] = [];
  others: string[][] = [];
  run(s: Situation, otherSchemes: string[]): Promise<CoachResult> {
    this.situations.push(s);
    this.others.push(otherSchemes);
    const rejected = s.case === 'rejected';
    return Promise.resolve({
      advice: {
        headline: said(rejected ? 'This is not the end.' : 'One more step.'),
        requests: s.requests.map((r) => ({ requestId: r.id, meaning: said(`What ${r.id} means`), bring: said(`Bring for ${r.id}`), where: 'reply' as const })),
        reason: rejected ? said('The scheme rules did not fit this time.') : null,
        fixes: rejected ? [{ text: said('Start the next option.'), where: 'next_option' as const }] : [],
        nextStep: rejected ? said('Try the next option.') : null,
      },
      questions: s.answers.length ? [] : [{ question: said('Do you have the licence at home?'), about: s.requests.length ? ['r1'] : ['rejection'] }],
      conversation: [{ role: 'user', content: 'briefing' }],
    });
  }
}

const NAME = 'Meena Demo';
const PASSWORD = 'e2e desk test password';
const DISTRICT = 'hassan';

const tailorFacts = (district: string): [string, string | number][] => [
  ['business_stage', 'running'],
  ['activity_sector', 'services'],
  ['activity', 'Tailoring shop, blouses and school uniforms'],
  ['traditional_trade', 'tailor'],
  ['business_age_years', 8],
  ['district', district],
  ['area', 'rural'],
  ['gender', 'female'],
  ['age', 35],
  ['social_category', 'general'],
  ['is_minority', 'false'],
  ['loan_amount', 50000],
  ['loan_purpose', 'machines'],
  ['loan_default', 'false'],
  ['govt_scheme_loan_5y', 'none'],
  ['govt_employee_family', 'false'],
  ['existing_loans', 'done'],
  ['heard_of_schemes', 'MUDRA, from a friend'],
  ['last_loan_attempt', 'The bank asked for collateral'],
];

describe('The agent team: never give up', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  let agent: NeverGiveUpService;
  let seed = 700;
  const coach = new FakeCoach();

  beforeAll(async () => {
    process.env.AGENT_MODE = 'scripted';
    // Runs start on their own from file steps, a moment later.
    process.env.NEVER_GIVE_UP_DEBOUNCE_MS = '30';
    process.env.DOCUMENT_STORAGE_DIR = mkdtempSync(join(tmpdir(), 'saathi-ngu-'));
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    await ensureCatalogLive(pool);
    // This test owns the MUDRA route in its district.
    await pool.query("delete from routing_rules where route_key = 'mudra' and district = $1", [DISTRICT]);
    app = await startApp((b) => b.overrideProvider(NEVER_GIVE_UP).useValue(coach).overrideProvider(DOCUMENT_READER).useValue(new FakeReader()));
    agent = app.get(NeverGiveUpService);
  });
  afterAll(async () => {
    delete process.env.NEVER_GIVE_UP_DEBOUNCE_MS;
    await app.close();
    await pool.end();
  });

  function upload(id: string, cookie: string, kind: string, file: Buffer, name = 'photo.png') {
    return request(app.getHttpServer() as App)
      .post(`/applications/${id}/documents`)
      .set('Origin', WEB)
      .set('Sec-Fetch-Site', 'same-origin')
      .set('Cookie', cookie)
      .field('kind', kind)
      .field('masked', kind === 'aadhaar' ? 'true' : 'false')
      .attach('file', file, name);
  }

  /** A staff account of this role, signed in. */
  async function staff(role: 'lender' | 'agency') {
    const email = `${role}-${randomUUID()}@saathi.test`;
    const hash = await new PasswordHasher().hash(PASSWORD);
    const { rows } = await pool.query("insert into users (role, email, name, password_hash) values ($1, $2, 'Test Officer', $3) returning id", [role, email, hash]);
    const res = await client(app).post('/auth/staff/sign-in', { email, password: PASSWORD }).expect(200);
    return { id: rows[0].id as string, email, cookie: sessionCookie(res) };
  }

  /** A branch in this test's district, with its officer, that receives MUDRA files. */
  async function branch() {
    const api = client(app);
    const admin = await signInAdmin(app, pool);
    const code = `ngu-${randomUUID().slice(0, 8)}`;
    await api.post('/desk/admin/organisations', { kind: 'lender', code, name: 'Test Branch, Hassan', district: DISTRICT }, admin.cookie).expect(201);
    await api.post('/desk/admin/routes', { routeKey: 'mudra', district: DISTRICT, organisationCode: code }, admin.cookie).expect(200);
    const officer = await staff('lender');
    await api.post('/desk/admin/members', { email: officer.email, organisationCode: code }, admin.cookie).expect(200);
    return officer;
  }

  /** The tailor, with her documents and bank statement, who has approved and sent her file for this scheme. */
  async function sentFile(language: string, district: string, schemeId: string) {
    const api = client(app);
    const { cookie, body } = await signInWithPhone(app, undefined, language);
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language, ai: true }, cookie).expect(200);
    const id = (await api.post('/applications', {}, cookie).expect(200)).body.application.id as string;
    await api.post(`/applications/${id}/loans`, { lenderType: 'moneylender', amount: 40000, ratePercent: 3, ratePeriod: 'month' }, cookie).expect(201);
    await answerInterview(api, id, cookie, tailorFacts(district));
    await api.get(`/applications/${id}/results`, cookie).expect(200);
    await api.post(`/applications/${id}/choice`, { path: 'scheme', schemeId }, cookie).expect(200);
    await api.patch('/me', { name: NAME }, cookie).expect(200);
    const docs = (await api.get(`/applications/${id}/documents`, cookie).expect(200)).body;
    for (const item of docs.checklist as { required: boolean; status: string; kinds: { kind: string }[] }[]) {
      if (!item.required || item.status !== 'missing') continue;
      const kind = item.kinds[0].kind;
      const label = kind === 'aadhaar' ? { kind, name: NAME, aadhaar: coveredAadhaar(testAadhaar('34567890125')) } : { kind, name: NAME };
      const res = await upload(id, cookie, kind, testPng(800, 600, label, seed++)).expect(201);
      if (res.body.complete) break;
    }
    await request(app.getHttpServer() as App)
      .post(`/applications/${id}/income/documents`)
      .set('Origin', WEB)
      .set('Sec-Fetch-Site', 'same-origin')
      .set('Cookie', cookie)
      .field('kind', 'statement')
      .attach('file', canaraCsv(tailorFixture()), 'canara.csv')
      .expect(201);
    const file = (await api.get(`/applications/${id}/file`, cookie).expect(200)).body;
    expect(file.missing).toEqual([]);
    await api.post(`/applications/${id}/file/approve`, { digest: file.digest }, cookie).expect(200);
    await api.post(`/applications/${id}/file/send`, {}, cookie).expect(200);
    return { cookie, id, userId: body.user.id as string };
  }

  const view = async (id: string, cookie: string) => (await client(app).get(`/applications/${id}/team/never-give-up`, cookie).expect(200)).body;

  /** Waits for the run a file step or an answer started by itself. */
  async function settled(id: string, cookie: string, until: (v: { status: string; report: { case: string } | null }) => boolean = () => true) {
    for (let i = 0; i < 100; i++) {
      const v = await view(id, cookie);
      if ((v.status === 'done' || v.status === 'failed') && until(v)) return v;
      await new Promise((r) => setTimeout(r, 30));
    }
    throw new Error('the agent did not finish');
  }

  const fileState = async (id: string) =>
    (await pool.query("select f.status, (select count(*)::int from file_events e where e.file_id = f.id) as events, (select count(*)::int from file_requests r where r.file_id = f.id and r.status = 'open') as open from lending_files f where f.application_id = $1", [id])).rows[0];

  it('a file sent back: explains each request on its own; after a no: the reason, a fix and the rules engine’s next option', async () => {
    const api = client(app);
    const officer = await branch();
    const tailor = await sentFile('kn', DISTRICT, 'mudra');
    expect(await view(tailor.id, tailor.cookie)).toMatchObject({ agent: 'never_give_up', status: 'none', report: null });

    // The officer asks for a document and an answer: the agent runs on its own.
    const fileId = (await api.get('/desk/files', officer.cookie).expect(200)).body.files.find((f: { status: string }) => f.status === 'received').id as string;
    await api
      .post(`/desk/files/${fileId}/requests`, { items: [{ kind: 'document', documentKind: 'business_proof', note: 'Shop licence from the panchayat, please.' }, { kind: 'question', note: 'Who buys from you?' }] }, officer.cookie)
      .expect(200);
    const before = await fileState(tailor.id);
    let advice = await settled(tailor.id, tailor.cookie);
    const status = (await api.get(`/applications/${tailor.id}/status`, tailor.cookie).expect(200)).body;
    const open = status.openRequests as { id: string; kind: string }[];
    const doc = open.find((r) => r.kind === 'document')!;
    const question = open.find((r) => r.kind === 'question')!;
    expect(advice).toMatchObject({ status: 'done', case: 'sent_back', error: null });
    expect(advice.report).toMatchObject({ case: 'sent_back', language: 'kn', headline: said('One more step.'), reason: null, fixes: [], nextOption: null });
    expect(advice.report.requests.map((r: { requestId: string }) => r.requestId).sort()).toEqual([doc.id, question.id].sort());
    expect(advice.report.requests[0]).toMatchObject({ meaning: said('What r1 means'), where: 'reply' });
    expect(advice.questions).toEqual([expect.objectContaining({ id: 'a1', answer: null, about: ['r1'] })]);
    expect(advice).not.toHaveProperty('conversation');

    // What it saw: the requests and the sent file, without her name, the branch's name or her phone.
    const seen = coach.situations.at(-1)!;
    expect(seen).toMatchObject({ language: 'kn', case: 'sent_back', sentTo: 'bank branch', applied: { path: 'scheme', scheme: 'PM MUDRA loan' } });
    expect(seen.requests.map((r) => r.id)).toEqual(['r1', 'r2']);
    expect(seen.requests).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'document', document: 'Shop licence, vending certificate or trade licence', note: 'Shop licence from the panchayat, please.' }),
        expect.objectContaining({ kind: 'question', note: 'Who buys from you?' }),
      ]),
    );
    expect(seen.income?.monthlyIncome).toBeGreaterThan(0);
    expect(JSON.stringify(seen)).not.toMatch(/Meena|Hassan|Test Branch/);
    expect(coach.others.at(-1)).not.toContain('mudra');
    // It only advised: the file, its steps and the open requests are as they were.
    expect(await fileState(tailor.id)).toEqual(before);
    expect(before).toMatchObject({ status: 'waiting_on_applicant', open: 2 });

    // She answers its question: it looks again, with her answer.
    const runs = coach.situations.length;
    await api.post(`/applications/${tailor.id}/team/never-give-up/questions/a1`, { answer: 'Yes, from the panchayat' }, tailor.cookie).expect(200);
    advice = await settled(tailor.id, tailor.cookie);
    expect(coach.situations).toHaveLength(runs + 1);
    expect(coach.situations.at(-1)!.answers).toEqual([{ id: 'a1', question: 'Do you have the licence at home?', answer: 'Yes, from the panchayat' }]);
    expect(advice.questions).toHaveLength(1);

    // She replies to the question: only the document is left, and answering one of two needs no new advice.
    await api.post(`/applications/${tailor.id}/requests/${question.id}/reply`, { text: 'Schools and families nearby' }, tailor.cookie).expect(200);
    await new Promise((r) => setTimeout(r, 200));
    advice = await settled(tailor.id, tailor.cookie);
    expect(coach.situations).toHaveLength(runs + 1);
    expect(advice.report.requests.map((r: { requestId: string }) => r.requestId)).toEqual([doc.id]);

    // The officer says no. The agent explains, with the next option from the rules engine, not its own.
    await api.post(`/desk/files/${fileId}/decision`, { decision: 'reject', reason: 'not_eligible', note: 'Not a fit for this scheme.' }, officer.cookie).expect(200);
    advice = await settled(tailor.id, tailor.cookie, (v) => v.report?.case === 'rejected');
    const next = (await api.get(`/applications/${tailor.id}/next-option`, tailor.cookie).expect(200)).body;
    expect(advice.report).toMatchObject({ case: 'rejected', requests: [], reason: said('The scheme rules did not fit this time.'), fixes: [{ text: said('Start the next option.'), where: 'next_option' }] });
    const fromRules = coach.situations.at(-1)!;
    expect(fromRules.rejection).toMatchObject({ reason: 'not_eligible', note: 'Not a fit for this scheme.' });
    if (next.suggestion) {
      expect(advice.report.nextOption).toMatchObject({ path: next.suggestion.path, schemeId: next.suggestion.schemeId, status: next.suggestion.status, words: said('Try the next option.') });
      expect(fromRules.nextOption).toMatchObject({ path: next.suggestion.path });
      expect(advice.report.nextStep).toBeNull();
    } else {
      expect(advice.report.nextOption).toBeNull();
      expect(advice.report.nextStep).toEqual(said('Try the next option.'));
    }
    expect((await fileState(tailor.id)).status).toBe('rejected');

    const { rows } = await pool.query("select action from audit_events where action like 'team.%' and details->>'applicationId' = $1 and details->>'agent' = 'never_give_up' order by id", [tailor.id]);
    expect(rows.map((r) => r.action)).toEqual(['team.ran', 'team.answered', 'team.ran', 'team.ran']);
  });

  it('a failed run is kept, and running again tries again', async () => {
    const api = client(app);
    const officer = await branch();
    const tailor = await sentFile('en', DISTRICT, 'mudra');
    await api.post(`/applications/${tailor.id}/team/never-give-up/rerun`, {}, tailor.cookie).expect(409);
    const fileId = (await api.get('/desk/files', officer.cookie).expect(200)).body.files.find((f: { status: string }) => f.status === 'received').id as string;
    const run = vi.spyOn(coach, 'run').mockRejectedValueOnce(new Error('overloaded'));
    await api.post(`/desk/files/${fileId}/decision`, { decision: 'reject', reason: 'documents', note: 'The licence photo is unclear.' }, officer.cookie).expect(200);
    expect(await settled(tailor.id, tailor.cookie)).toMatchObject({ status: 'failed', error: 'Error', report: null });
    run.mockRestore();
    // Nothing changed: a scheduled run does nothing.
    expect(await agent.run(tailor.id)).toBe('ran');
    expect(await agent.run(tailor.id)).toBe('skipped');
    await api.post(`/applications/${tailor.id}/team/never-give-up/rerun`, {}, tailor.cookie).expect(200);
    const done = await settled(tailor.id, tailor.cookie);
    expect(done.report).toMatchObject({ case: 'rejected', language: 'en', nextOption: null });
    expect(done.report.nextStep).toEqual(said('Try the next option.'));
  });

  it('is only for the owner, with the notice agreed', async () => {
    const api = client(app);
    const { cookie } = await signInWithPhone(app);
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'en', ai: true }, cookie).expect(200);
    const id = (await api.post('/applications', {}, cookie).expect(200)).body.application.id as string;
    expect(await view(id, cookie)).toMatchObject({ status: 'none', report: null });
    const other = await signInWithPhone(app);
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'en' }, other.cookie).expect(200);
    await api.get(`/applications/${id}/team/never-give-up`, other.cookie).expect(404);
    await api.post(`/applications/${id}/team/never-give-up/questions/a1`, { answer: 'x' }, other.cookie).expect(404);
    await api.post(`/applications/${id}/team/never-give-up/questions/x1`, { answer: 'x' }, cookie).expect(400);
    await api.post(`/applications/${id}/team/never-give-up/questions/a1`, { answer: 'x' }, cookie).expect(404);
    await api.post('/consent/withdraw', {}, cookie).expect(200);
    await api.get(`/applications/${id}/team/never-give-up`, cookie).expect(403);
  });
});
