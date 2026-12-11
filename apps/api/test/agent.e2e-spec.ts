import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { PasswordHasher } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Pool } from 'pg';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AgentRunner } from '../src/agent-tasks/agent-runner.service.js';
import { Clock } from '../src/agent-tasks/clock.js';
import { renderSms } from '../src/agent-tasks/templates.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { CURRENT_NOTICE_VERSION } from '../src/consent/notice.js';
import { DOCUMENT_READER, type DocumentReader, type ReadResult } from '../src/documents/reader/reader.js';
import { istDate } from '../src/sms/quiet-hours.js';
import { smsTextProblem, UnsafeSmsError } from '../src/sms/sms-safety.js';
import { LogSmsSender, SMS_SENDER } from '../src/sms/sms-sender.js';
import { RecipientRefusedError, SmsService } from '../src/sms/sms.service.js';
import { client, sessionCookie, signInWithPhone, WEB } from './support/app.js';
import { coveredAadhaar, readTestLabel, testAadhaar, testPng } from './support/documents.js';
import { canaraCsv, tailorFixture } from './support/income-fixtures.js';
import { ensureCatalogLive, signInAdmin } from './support/staff.js';
import { answerInterview } from './support/interview.js';

/** Stands in for Claude: "reads" what the test wrote into the PNG. No network, no cost. */
class FakeReader implements DocumentReader {
  readonly mode = 'claude' as const;
  read(file: Buffer): Promise<ReadResult> {
    const label = readTestLabel(file);
    if (!label) return Promise.resolve({ readable: false, kind: 'unknown' });
    return Promise.resolve({ readable: true, kind: label.kind as ReadResult['kind'], name: label.name, aadhaarNumber: label.aadhaar });
  }
}

/** The clock the agent sees. The test moves it; nothing waits for real days. */
class TestClock {
  current = new Date();
  now() {
    return new Date(this.current);
  }
}

const NAME = 'Lakshmi Ramesh';
const AADHAAR = testAadhaar('34567890123');
const PASSWORD = 'e2e agent test password';
const DAY = 24 * 60 * 60 * 1000;

const TAILOR: [string, string | number][] = [
  ['business_stage', 'running'],
  ['activity_sector', 'services'],
  ['activity', 'Tailoring shop, blouses and school uniforms'],
  ['traditional_trade', 'tailor'],
  ['business_age_years', 8],
  ['district', 'kolar'],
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

// The phase 5 "done when", through the API with a controllable clock: an application left with a missing document gets
// a reminder, then a follow-up, then a helper alert, all automatic; a rejected applicant is offered another scheme that fits.
describe('The agent works on its own', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  let runner: AgentRunner;
  const clock = new TestClock();
  const sms = new LogSmsSender();
  let seed = 500;
  /** 11:00 tomorrow, India time: day time, so texts may go. */
  let t0: Date;
  const at = (days: number) => {
    clock.current = new Date(t0.getTime() + days * DAY);
    return clock.current;
  };
  const textsTo = (phone: string) => sms.outbox.filter((m) => m.to === `+91${phone}`).map((m) => m.text);

  beforeAll(async () => {
    process.env.AGENT_MODE = 'scripted';
    process.env.AGENT_JOBS = 'off';
    process.env.AGENT_REMIND_AFTER_DAYS = '1';
    process.env.AGENT_STUCK_AFTER_DAYS = '3';
    process.env.SMS_QUIET_START_HOUR = '21';
    process.env.SMS_QUIET_END_HOUR = '8';
    process.env.SMS_DAILY_CAP = '2';
    process.env.DOCUMENT_STORAGE_DIR = mkdtempSync(join(tmpdir(), 'saathi-agent-'));
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    await ensureCatalogLive(pool);
    // Only this test's open applications: earlier runs' leftovers would only slow the agent's passes down.
    await pool.query('update applications set closed_at = now() where closed_at is null');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DOCUMENT_READER)
      .useValue(new FakeReader())
      .overrideProvider(Clock)
      .useValue(clock)
      .overrideProvider(SMS_SENDER)
      .useValue(sms)
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: ['error'] });
    configureApp(app);
    await app.init();
    runner = app.get(AgentRunner);
    t0 = new Date(`${istDate(new Date(Date.now() + DAY))}T05:30:00Z`);
  });
  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  function upload(id: string, cookie: string, kind: string, file: Buffer) {
    return request(app.getHttpServer() as App)
      .post(`/applications/${id}/documents`)
      .set('Origin', WEB)
      .set('Sec-Fetch-Site', 'same-origin')
      .set('Cookie', cookie)
      .field('kind', kind)
      .field('masked', kind === 'aadhaar' ? 'true' : 'false')
      .attach('file', file, 'photo.png');
  }

  /** The Kolar tailor, in Kannada, who chose MUDRA and uploaded her Aadhaar (identity and address). Photo and quotation missing. */
  async function tailorWithMudra(language = 'kn') {
    const api = client(app);
    const { cookie, body, phone } = await signInWithPhone(app, undefined, language);
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language }, cookie).expect(200);
    const id = (await api.post('/applications', {}, cookie).expect(200)).body.application.id as string;
    await answerInterview(api, id, cookie, TAILOR);
    await api.get(`/applications/${id}/results`, cookie).expect(200);
    await api.post(`/applications/${id}/choice`, { path: 'scheme', schemeId: 'mudra' }, cookie).expect(200);
    await api.patch('/me', { name: NAME }, cookie).expect(200);
    await upload(id, cookie, 'aadhaar', testPng(800, 600, { kind: 'aadhaar', name: NAME, aadhaar: coveredAadhaar(AADHAAR) }, seed++)).expect(201);
    return { cookie, id, userId: body.user.id as string, phone };
  }

  async function staff(role: 'lender' | 'agency') {
    const email = `${role}-${randomUUID()}@saathi.test`;
    const hash = await new PasswordHasher().hash(PASSWORD);
    const { rows } = await pool.query("insert into users (role, email, name, password_hash) values ($1, $2, 'Test Officer', $3) returning id", [role, email, hash]);
    const res = await client(app).post('/auth/staff/sign-in', { email, password: PASSWORD }).expect(200);
    return { id: rows[0].id as string, email, cookie: sessionCookie(res) };
  }

  const tasksOf = async (applicationId: string) =>
    (await pool.query('select kind, key, status, step, detail from agent_tasks where application_id = $1 order by opened_at', [applicationId])).rows as {
      kind: string;
      key: string;
      status: string;
      step: string;
      detail: Record<string, unknown>;
    }[];

  it('a missing document: a reminder, then a follow-up, then a helper alert, all automatic', async () => {
    const api = client(app);
    const admin = await signInAdmin(app, pool);
    const tailor = await tailorWithMudra('kn');
    const factsBefore = (await pool.query('select facts from profiles where user_id = $1', [tailor.userId])).rows[0].facts;

    // Day 0: the agent puts it on its to-do list. Too early to text.
    at(0);
    await runner.runOnce();
    let tasks = await tasksOf(tailor.id);
    expect(tasks).toMatchObject([{ kind: 'missing_documents', status: 'open', step: 'open', detail: { missing: ['photo', 'quotation'] } }]);
    expect(textsTo(tailor.phone)).toEqual([]);
    // Running again changes nothing.
    await runner.runOnce();
    expect(await tasksOf(tailor.id)).toHaveLength(1);

    // The applicant sees the to-do list.
    const todo = (await api.get(`/applications/${tailor.id}/todo`, tailor.cookie).expect(200)).body;
    expect(todo.tasks).toMatchObject([{ kind: 'missing_documents', waitingOn: 'applicant', missing: ['photo', 'quotation'] }]);
    const stranger = await signInWithPhone(app);
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'en' }, stranger.cookie).expect(200);
    await api.get(`/applications/${tailor.id}/todo`, stranger.cookie).expect(404);

    // Day 1: a reminder by SMS, in Kannada, to her own phone. Two runs at once still send it once.
    at(1);
    await Promise.all([runner.runOnce(), runner.runOnce()]);
    await runner.runOnce();
    expect(textsTo(tailor.phone)).toEqual([renderSms('missing_documents.remind', 'kn')]);
    expect((await tasksOf(tailor.id))[0].step).toBe('reminded');

    // Day 1¼: she adds her photo. That is progress: the follow-ups start again from now, for what is left.
    await upload(tailor.id, tailor.cookie, 'photo', testPng(600, 800, { kind: 'photo' }, seed++)).expect(201);
    at(1.25);
    await runner.runOnce();
    tasks = await tasksOf(tailor.id);
    expect(tasks[0]).toMatchObject({ step: 'open', detail: { missing: ['quotation'] } });
    // A day later, a new reminder for the quotation.
    at(2.25);
    await runner.runOnce();
    expect(textsTo(tailor.phone)).toHaveLength(2);

    // Day 5, 22:00 in India: the follow-up is due, but it's night. Nothing goes out.
    at(5 + 11 / 24);
    await runner.runOnce();
    expect(textsTo(tailor.phone)).toHaveLength(2);
    expect((await tasksOf(tailor.id))[0].step).toBe('reminded');
    // Day 6, 11:00: the follow-up goes.
    at(6);
    await runner.runOnce();
    expect(textsTo(tailor.phone)).toEqual([
      renderSms('missing_documents.remind', 'kn'),
      renderSms('missing_documents.remind', 'kn'),
      renderSms('missing_documents.follow_up', 'kn'),
    ]);

    // Day 9: still stuck. A helper is alerted; she gets no more texts about it.
    at(9);
    await runner.runOnce();
    await runner.runOnce();
    expect(textsTo(tailor.phone)).toHaveLength(3);
    expect((await tasksOf(tailor.id))[0].step).toBe('escalated');
    const alerts = (await api.get('/agent/alerts', admin.cookie).expect(200)).body.alerts.filter((a: { applicationId: string }) => a.applicationId === tailor.id);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ reason: 'missing_documents', waitingOn: 'applicant', missing: ['quotation'] });
    expect(alerts[0].daysWaiting).toBeGreaterThanOrEqual(7);
    // Applicants can't see the alerts.
    await api.get('/agent/alerts', tailor.cookie).expect(403);

    // Every text: from a template, with no numbers, amounts, Aadhaar or links; her phone is not copied anywhere.
    const rows = (await pool.query('select row_to_json(s)::text as t, text, status from sms_messages s where user_id = $1', [tailor.userId])).rows as { t: string; text: string; status: string }[];
    expect(rows).toHaveLength(3);
    for (const row of rows) {
      expect(row.status).toBe('sent');
      expect(smsTextProblem(row.text)).toBeNull();
      expect(row.t).not.toContain(tailor.phone);
      expect(row.t).not.toContain(AADHAAR.slice(0, 8));
    }
    // Her history shows what the agent did, with ids only.
    const history = (await api.get('/me/history', tailor.cookie).expect(200)).body.events as { action: string; details: unknown }[];
    expect(history.map((e) => e.action)).toEqual(expect.arrayContaining(['agent.reminded', 'agent.followed-up', 'agent.alerted']));
    expect(JSON.stringify(history)).not.toContain(tailor.phone);

    // She adds the quotation: the item is done, the helper alert closes, and the file now waits for her yes.
    await upload(tailor.id, tailor.cookie, 'quotation', testPng(800, 600, { kind: 'quotation' }, seed++)).expect(201);
    at(9.1);
    await runner.runOnce();
    tasks = await tasksOf(tailor.id);
    expect(tasks.map((t) => [t.kind, t.status])).toEqual([
      ['missing_documents', 'done'],
      ['approval', 'open'],
    ]);
    expect((await api.get('/agent/alerts', admin.cookie).expect(200)).body.alerts.some((a: { applicationId: string }) => a.applicationId === tailor.id)).toBe(false);

    // Safety: the agent reminds her to check and say yes, but never approves or sends for her, and never changes her answers.
    for (const day of [10.1, 13.2, 16.3, 30]) {
      at(day);
      await runner.runOnce();
    }
    expect(textsTo(tailor.phone).slice(3)).toEqual([renderSms('approval.remind', 'kn'), renderSms('approval.follow_up', 'kn')]);
    const sent = await pool.query('select count(*)::int as n from application_approvals where application_id = $1', [tailor.id]);
    expect(sent.rows[0].n).toBe(0);
    expect((await pool.query('select count(*)::int as n from lending_files where application_id = $1', [tailor.id])).rows[0].n).toBe(0);
    expect((await pool.query('select facts from profiles where user_id = $1', [tailor.userId])).rows[0].facts).toEqual(factsBefore);
    const file = (await api.get(`/applications/${tailor.id}/file`, tailor.cookie).expect(200)).body;
    expect(file.sentAt).toBeNull();
    expect(file.approval).toBeNull();
  });

  it('a stuck file at the bank, a request, a rejection, and the next option that fits', async () => {
    const api = client(app);
    const admin = await signInAdmin(app, pool);
    const suffix = randomUUID().slice(0, 8);
    await api.post('/desk/admin/organisations', { kind: 'lender', code: `canara-kolar-p5-${suffix}`, name: 'Canara Bank, Kolar branch', district: 'kolar' }, admin.cookie).expect(201);
    await api.post('/desk/admin/organisations', { kind: 'lender', code: `sbi-mysuru-p5-${suffix}`, name: 'SBI, Mysuru branch', district: 'mysuru' }, admin.cookie).expect(201);
    await api.post('/desk/admin/routes', { routeKey: 'mudra', district: 'kolar', organisationCode: `canara-kolar-p5-${suffix}` }, admin.cookie).expect(200);
    const officer = await staff('lender');
    const other = await staff('lender');
    await api.post('/desk/admin/members', { email: officer.email, organisationCode: `canara-kolar-p5-${suffix}` }, admin.cookie).expect(200);
    await api.post('/desk/admin/members', { email: other.email, organisationCode: `sbi-mysuru-p5-${suffix}` }, admin.cookie).expect(200);

    // The tailor completes, approves and sends her MUDRA file herself.
    const tailor = await tailorWithMudra('kn');
    await upload(tailor.id, tailor.cookie, 'photo', testPng(600, 800, { kind: 'photo' }, seed++)).expect(201);
    await upload(tailor.id, tailor.cookie, 'quotation', testPng(800, 600, { kind: 'quotation' }, seed++)).expect(201);
    await request(app.getHttpServer() as App)
      .post(`/applications/${tailor.id}/income/documents`)
      .set('Origin', WEB)
      .set('Sec-Fetch-Site', 'same-origin')
      .set('Cookie', tailor.cookie)
      .field('kind', 'statement')
      .attach('file', canaraCsv(tailorFixture()), 'canara.csv')
      .expect(201);
    const file = (await api.get(`/applications/${tailor.id}/file`, tailor.cookie).expect(200)).body;
    await api.post(`/applications/${tailor.id}/file/approve`, { digest: file.digest }, tailor.cookie).expect(200);
    expect((await api.post(`/applications/${tailor.id}/file/send`, {}, tailor.cookie).expect(200)).body.sentTo).toEqual({ name: 'Canara Bank, Kolar branch', desk: 'lender' });
    const fileId = (await pool.query('select id from lending_files where application_id = $1', [tailor.id])).rows[0].id as string;
    const textsBefore = textsTo(tailor.phone).length;

    // With the branch, nothing happening. After 3 quiet days, a follow-up note on the branch's desk (officers are never texted).
    at(0);
    await runner.runOnce();
    expect(await tasksOf(tailor.id)).toMatchObject([{ kind: 'lender_reply', status: 'open', step: 'open' }]);
    at(3);
    await runner.runOnce();
    const desk = (await api.get('/agent/alerts', officer.cookie).expect(200)).body.alerts;
    expect(desk).toMatchObject([{ applicationId: tailor.id, fileId, reason: 'lender_reply', waitingOn: 'lender' }]);
    expect((await api.get('/agent/alerts', other.cookie).expect(200)).body.alerts).toEqual([]);
    // 3 more days: a helper is alerted too.
    at(6);
    await runner.runOnce();
    const helperAlerts = (await api.get('/agent/alerts', admin.cookie).expect(200)).body.alerts.filter((a: { applicationId: string }) => a.applicationId === tailor.id);
    expect(helperAlerts).toMatchObject([{ reason: 'lender_reply', waitingOn: 'lender' }]);
    expect(textsTo(tailor.phone)).toHaveLength(textsBefore);

    // The officer asks for one more document: the alerts close, and the agent now waits on her.
    await api.post(`/desk/files/${fileId}/requests`, { items: [{ kind: 'document', documentKind: 'business_proof', note: 'Shop licence, please.' }] }, officer.cookie).expect(200);
    at(6.1);
    await runner.runOnce();
    expect((await api.get('/agent/alerts', officer.cookie).expect(200)).body.alerts).toEqual([]);
    expect((await tasksOf(tailor.id)).filter((t) => t.status === 'open')).toMatchObject([{ kind: 'lender_request', step: 'open' }]);
    at(7.1);
    await runner.runOnce();
    expect(textsTo(tailor.phone).slice(textsBefore)).toEqual([renderSms('lender_request.remind', 'kn')]);

    // She replies; then the branch says no.
    const status = (await api.get(`/applications/${tailor.id}/status`, tailor.cookie).expect(200)).body;
    const uploaded = (await upload(tailor.id, tailor.cookie, 'business_proof', testPng(800, 600, { kind: 'business_proof', name: NAME }, seed++)).expect(201)).body;
    await api.post(`/applications/${tailor.id}/requests/${status.openRequests[0].id}/reply`, { documentId: uploaded.document.id }, tailor.cookie).expect(200);
    at(7.2);
    await runner.runOnce();
    expect((await tasksOf(tailor.id)).filter((t) => t.status === 'open').map((t) => t.kind)).toEqual(['lender_reply']);
    await api.get(`/applications/${tailor.id}/next-option`, tailor.cookie).expect(409);
    await api
      .post(`/desk/files/${fileId}/decision`, { decision: 'reject', reason: 'income_too_low', note: 'Income too low for this amount.' }, officer.cookie)
      .expect(200);

    // The agent tells her there is news (never "rejected" in a text), once.
    at(7.3);
    await runner.runOnce();
    await runner.runOnce();
    expect(textsTo(tailor.phone).slice(textsBefore)).toEqual([renderSms('lender_request.remind', 'kn'), renderSms('next_option.notify', 'kn')]);
    expect((await tasksOf(tailor.id)).filter((t) => t.status === 'open')).toMatchObject([{ kind: 'next_option', step: 'reminded' }]);

    // In Saathi: why, simply, and another scheme that fits, from the rules engine re-run on her answers, without MUDRA.
    const next = (await api.get(`/applications/${tailor.id}/next-option`, tailor.cookie).expect(200)).body;
    expect(next.rejected).toMatchObject({ path: 'scheme', schemeId: 'mudra', reason: 'income_too_low', note: 'Income too low for this amount.', by: 'Canara Bank, Kolar branch' });
    expect(next.rejected.schemeName.kn).toBeTruthy();
    expect(next.suggestion).toBeNull();
    await api.post(`/applications/${tailor.id}/next-option/start`, {}, tailor.cookie).expect(409);
    const started = (await api.post(`/applications/${tailor.id}/next-option/start`, { amount: 25_000 }, tailor.cookie).expect(200)).body;
    expect(started.applicationId).not.toBe(tailor.id);
    await api.post('/applications', {}, tailor.cookie).expect(200);
    await answerInterview(api, started.applicationId, tailor.cookie, []);
    await api.post(`/applications/${started.applicationId}/choice`, { path: 'bank_loan' }, tailor.cookie).expect(200);
    const check = (await api.get(`/applications/${started.applicationId}/documents`, tailor.cookie)).body;
    const reusable = check.checklist.flatMap((i: { reusable: { id: string }[] }) => i.reusable);
    expect(reusable.length).toBeGreaterThan(0);
    const reused = await api.post(`/applications/${started.applicationId}/documents/${reusable[0].id}/reuse`, {}, tailor.cookie).expect(201);
    expect(reused.body.accepted).toBe(true);
    await api.get(`/applications/${tailor.id}/next-option`, tailor.cookie).expect(404);
    at(7.4);
    await runner.runOnce();
    expect((await tasksOf(tailor.id)).filter((t) => t.status === 'open')).toEqual([]);
    expect((await tasksOf(started.applicationId)).some((t) => t.status === 'open')).toBe(true);
  });

  it('texts go only to the applicant’s own phone, with consent, by day, within the daily limit, and safe', async () => {
    const service = app.get(SmsService);
    const tailor = await tailorWithMudra('hi');
    const policy = { quietStartHour: 21, quietEndHour: 8, dailyCap: 2 };
    const message = (key: string, text = 'Saathi: test reminder. Open Saathi.') => ({ applicationId: tailor.id, dedupeKey: `${key}-${tailor.id}`, template: 'test', text: () => text, now: at(40) });

    // Never to another number.
    await expect(service.sendToApplicant(message('a'), policy, '+919999999999')).rejects.toBeInstanceOf(RecipientRefusedError);
    // Never a text with an Aadhaar number, an amount or a link.
    await expect(service.sendToApplicant(message('b', `Aadhaar ${AADHAAR}`), policy)).rejects.toBeInstanceOf(UnsafeSmsError);
    await expect(service.sendToApplicant(message('c', 'Your income is ₹38,333'), policy)).rejects.toBeInstanceOf(UnsafeSmsError);
    expect(textsTo(tailor.phone)).toEqual([]);

    // At most 2 a day; the same message only once.
    expect((await service.sendToApplicant(message('d'), policy)).status).toBe('sent');
    expect((await service.sendToApplicant(message('d'), policy)).status).toBe('duplicate');
    expect((await service.sendToApplicant(message('e'), policy)).status).toBe('sent');
    expect(await service.sendToApplicant(message('f'), policy)).toEqual({ status: 'deferred', why: 'daily_cap' });
    // At night: later.
    expect(await service.sendToApplicant({ ...message('g'), now: at(41 + 12 / 24) }, policy)).toEqual({ status: 'deferred', why: 'quiet_hours' });

    // After she withdraws her agreement, nothing more.
    await client(app).post('/consent/withdraw', {}, tailor.cookie).expect((res) => expect([200, 201, 204]).toContain(res.status));
    expect(await service.sendToApplicant({ ...message('h'), now: at(42) }, policy)).toEqual({ status: 'skipped', why: 'no_consent' });
    expect(textsTo(tailor.phone)).toHaveLength(2);
  });
});
