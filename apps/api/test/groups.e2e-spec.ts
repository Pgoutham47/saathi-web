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
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { CURRENT_NOTICE_VERSION } from '../src/consent/notice.js';
import { DOCUMENT_READER, type DocumentReader, type ReadResult } from '../src/documents/reader/reader.js';
import { client, randomPhone, sessionCookie, signInWithPhone, WEB } from './support/app.js';
import { coveredAadhaar, readTestLabel, testAadhaar, testPng } from './support/documents.js';
import { canaraCsv, tailorFixture } from './support/income-fixtures.js';
import { ensureCatalogLive, signInAdmin } from './support/staff.js';

/** Stands in for Claude: "reads" what the test wrote into the PNG. No network, no cost. */
class FakeReader implements DocumentReader {
  readonly mode = 'claude' as const;
  read(file: Buffer): Promise<ReadResult> {
    const label = readTestLabel(file);
    if (!label) return Promise.resolve({ readable: false, kind: 'unknown' });
    return Promise.resolve({ readable: true, kind: label.kind as ReadResult['kind'], name: label.name, aadhaarNumber: label.aadhaar });
  }
}

const PASSWORD = 'e2e federation test password';

/** The SHG's answers to the questions the interview still asks a group (no age, gender, caste or religion). */
const groupAnswers: Record<string, string | number> = {
  business_stage: 'running',
  activity_sector: 'manufacturing',
  activity: 'Papad and pickle making',
  traditional_trade: 'none',
  business_age_years: 1,
  loan_amount: 300000,
  loan_purpose: 'machines',
  loan_default: 'false',
  govt_scheme_loan_5y: 'none',
  govt_employee_family: 'false',
  existing_loans: 'done',
  heard_of_schemes: 'From Sanjeevini',
  last_loan_attempt: 'Never',
};

/** A vegetable vendor in Mandya, as the helper types the answers for him. */
const vendorAnswers: Record<string, string | number> = {
  business_stage: 'running',
  activity_sector: 'street_vending',
  activity: 'Vegetable cart',
  business_age_years: 6,
  district: 'mandya',
  area: 'urban',
  gender: 'male',
  age: 42,
  social_category: 'obc',
  is_minority: 'false',
  loan_amount: 20000,
  loan_purpose: 'stock',
  loan_default: 'false',
  govt_scheme_loan_5y: 'none',
  govt_employee_family: 'false',
  existing_loans: 'done',
  heard_of_schemes: 'No',
  last_loan_attempt: 'Never',
};

// Phase 6 "done when": an SHG leader applies for a group loan for her SHG; a helper at a cyber café completes an
// application for a vendor; the federation sees both, stuck ones first.
describe('Groups, helpers and the federation view', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  let seed = 600;
  const suffix = randomUUID().slice(0, 8);
  const federationCode = `kolar-okkoota-${suffix}`;

  beforeAll(async () => {
    if (process.env.AGENT_MODE !== 'scripted') process.env.AGENT_MODE = 'scripted';
    process.env.DOCUMENT_STORAGE_DIR = mkdtempSync(join(tmpdir(), 'saathi-groups-'));
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    await ensureCatalogLive(pool);
    await pool.query("delete from routing_rules where (route_key = 'shg-bank-linkage' and district = 'kolar') or (route_key = 'pm-svanidhi' and district = 'mandya')");
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DOCUMENT_READER)
      .useValue(new FakeReader())
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: ['error'] });
    configureApp(app);
    await app.init();
  });
  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  const api = () => client(app);

  function upload(path: string, cookie: string, fields: Record<string, string>, file: Buffer, name = 'photo.png') {
    const req = request(app.getHttpServer() as App).post(path).set('Origin', WEB).set('Sec-Fetch-Site', 'same-origin').set('Cookie', cookie);
    for (const [k, v] of Object.entries(fields)) req.field(k, v);
    return req.attach('file', file, name);
  }

  async function federationLogin() {
    const email = `federation-${randomUUID()}@saathi.test`;
    const hash = await new PasswordHasher().hash(PASSWORD);
    const { rows } = await pool.query("insert into users (role, email, name, password_hash) values ('federation', $1, 'Okkoota Coordinator', $2) returning id", [email, hash]);
    const res = await api().post('/auth/staff/sign-in', { email, password: PASSWORD }).expect(200);
    return { id: rows[0].id as string, email, cookie: sessionCookie(res) };
  }

  async function agree(cookie: string, language = 'en') {
    await api().post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language }, cookie).expect(200);
  }

  /** Answers whatever the interview asks next until it is done; returns the questions it asked. */
  async function interview(id: string, cookie: string, answers: Record<string, string | number>) {
    const asked: string[] = [];
    for (let i = 0; i < 40; i++) {
      const view = (await api().get(`/applications/${id}`, cookie).expect(200)).body;
      if (!view.question) break;
      const key = view.question.key as string;
      asked.push(key);
      // A question a scheme needs that this test doesn't care about: "not sure".
      if (!(key in answers) && !view.question.canSkip) throw new Error(`Unexpected question ${key}`);
      await api().post(`/applications/${id}/answer`, { fact: key, value: key in answers ? answers[key] : 'not_sure' }, cookie).expect(200);
    }
    return asked;
  }

  // Shared across the steps below (they run in order).
  let admin: { id: string; cookie: string };
  let federation: Awaited<ReturnType<typeof federationLogin>>;
  const helperPhone = randomPhone();
  let leader: { cookie: string; id: string };
  let groupId: string;
  let groupAccount: string;
  let groupApplication: string;
  let helper: { cookie: string; id: string };
  let vendorPhone: string;
  let vendorId: string;
  let vendorApplication: string;
  let helperActing: string;

  it('an admin sets up a federation; the federation registers a cyber café helper', async () => {
    admin = await signInAdmin(app, pool);
    await api().post('/federation/admin/federations', { code: federationCode, name: 'Kolar Mahila Okkoota', district: 'kolar' }, admin.cookie).expect(201);
    await api().post('/federation/admin/federations', { code: federationCode, name: 'Again' }, admin.cookie).expect(409);
    federation = await federationLogin();
    await api().get('/federation/overview', federation.cookie).expect(403);
    await api().post('/federation/admin/members', { email: federation.email, federationCode }, admin.cookie).expect(200);
    await api().post('/federation/admin/members', { email: federation.email, federationCode }, federation.cookie).expect(403);
    await api().post('/federation/helpers', { phone: helperPhone, name: 'Manju (Sri Cyber Centre)', kind: 'cyber_cafe' }, federation.cookie).expect(200);
    const helpers = (await api().get('/federation/helpers', federation.cookie).expect(200)).body.helpers;
    expect(helpers).toMatchObject([{ name: 'Manju (Sri Cyber Centre)', kind: 'cyber_cafe', phone: `••••••${helperPhone.slice(-4)}` }]);
  });

  it('an SHG leader sets up her group with its members and records', async () => {
    const signedIn = await signInWithPhone(app, undefined, 'kn');
    leader = { cookie: signedIn.cookie, id: signedIn.body.user.id };
    const body = {
      name: `Lakshmi SHG ${suffix}`,
      kind: 'shg',
      district: 'kolar',
      area: 'rural',
      formedOn: '2025-03',
      womenOnly: true,
      federationCode,
      members: [
        { name: 'Kavya', role: 'leader' },
        { name: 'Shanta', role: 'treasurer' },
        { name: 'Gowri', role: 'member' },
      ],
      records: { savings: 120000, internalLoans: 40000, meetingsPerMonth: 2, meetingsLast6Months: 12, booksUpdated: true, repayingOnTime: true },
    };
    // The notice first.
    await api().post('/groups', body, leader.cookie).expect(403);
    await agree(leader.cookie, 'kn');
    await api().post('/groups', { ...body, members: [{ name: 'Kavya', role: 'member' }, { name: 'Shanta', role: 'member' }] }, leader.cookie).expect(400);
    const created = (await api().post('/groups', body, leader.cookie).expect(201)).body;
    groupId = created.group.id;
    groupAccount = created.group.applicantId;
    expect(created.group).toMatchObject({ kind: 'shg', role: 'leader', federation: { code: federationCode }, formedOn: '2025-03-01' });
    expect(created.members.map((m: { name: string; consented: boolean }) => [m.name, m.consented])).toEqual([
      ['Kavya', true],
      ['Shanta', false],
      ['Gowri', false],
    ]);
    expect(created.readiness).toEqual({ activeSixMonths: true, meetsRegularly: true, booksUpdated: true, lendsToMembers: true, repayingOnTime: true });
    expect((await api().get('/groups', leader.cookie).expect(200)).body.groups).toMatchObject([{ id: groupId, role: 'leader' }]);

    // Shanta says yes to sharing with a code to her own phone (only its last 4 digits and a keyed hash are kept).
    const shanta = created.members[1].id as string;
    const shantaPhone = randomPhone();
    const code = (await api().post(`/groups/${groupId}/members/${shanta}/consent/code`, { phone: shantaPhone }, leader.cookie).expect(202)).body.devCode;
    await api().post(`/groups/${groupId}/members/${shanta}/consent/verify`, { phone: shantaPhone, code: '000000' === code ? '111111' : '000000' }, leader.cookie).expect(401);
    const code2 = (await api().post(`/groups/${groupId}/members/${shanta}/consent/code`, { phone: shantaPhone }, leader.cookie).expect(202)).body.devCode;
    const after = (await api().post(`/groups/${groupId}/members/${shanta}/consent/verify`, { phone: shantaPhone, code: code2 }, leader.cookie).expect(200)).body;
    expect(after.members[1]).toMatchObject({ consented: true, phoneEnding: shantaPhone.slice(-4) });
    const kept = (await pool.query('select row_to_json(m)::text as t from group_members m where id = $1', [shanta])).rows[0].t as string;
    expect(kept).not.toContain(shantaPhone.slice(3));
    // One phone, one member: Gowri's yes can't come from Shanta's phone, nor from a helper's or the leader's.
    const gowri = created.members[2].id as string;
    const inUse = await api().post(`/groups/${groupId}/members/${gowri}/consent/code`, { phone: shantaPhone }, leader.cookie).expect(400);
    expect(inUse.body.message).toBe('member-phone-in-use');
    // The member's code can't sign anyone in.
    await api().post('/auth/phone/verify', { phone: shantaPhone, code: code2 }).expect(401);
    const stored = await pool.query('select count(*)::int as n from group_members where name = $1 and group_id = $2', ['Shanta', groupId]);
    expect(stored.rows[0].n).toBe(1);

    // Someone else can't see or act for the group.
    const stranger = await signInWithPhone(app);
    await agree(stranger.cookie);
    await api().get(`/groups/${groupId}`, stranger.cookie).expect(404);
    await api().post(`/groups/${groupId}/act`, {}, stranger.cookie).expect(404);
  });

  it('the leader applies for a group loan for her SHG, acting for the group', async () => {
    const acted = await api().post(`/groups/${groupId}/act`, {}, leader.cookie).expect(200);
    expect(acted.body.acting).toEqual({ applicantId: groupAccount, as: 'group_leader' });
    leader.cookie = sessionCookie(acted);
    const me = (await api().get('/me', leader.cookie).expect(200)).body;
    expect(me.user).toMatchObject({ id: groupAccount, name: `Lakshmi SHG ${suffix}`, actingBy: { as: 'group_leader' } });
    expect(me.consent.given).toBe(true);
    expect((await api().get('/acting', leader.cookie).expect(200)).body.acting).toMatchObject({ applicantId: groupAccount, as: 'group_leader' });

    // The applicant's own controls stay with the applicant.
    await api().delete('/me', leader.cookie).expect(403);
    await api().patch('/me', { name: 'x' }, leader.cookie).expect(403);
    await api().post('/consent/withdraw', {}, leader.cookie).expect(403);
    await api().get('/me/history', leader.cookie).expect(403);

    groupApplication = (await api().post('/applications', {}, leader.cookie).expect(200)).body.application.id;
    const asked = await interview(groupApplication, leader.cookie, groupAnswers);
    for (const personOnly of ['age', 'gender', 'social_category', 'is_minority', 'district', 'area']) expect(asked).not.toContain(personOnly);

    const results = (await api().get(`/applications/${groupApplication}/results`, leader.cookie).expect(200)).body;
    const status = Object.fromEntries(results.schemes.map((s: { schemeId: string; status: string }) => [s.schemeId, s.status]));
    expect(status['shg-bank-linkage']).toBe('eligible');
    expect(status['stree-shakti']).toBe('eligible');
    for (const s of results.schemes as { questions: { key: string }[] }[]) for (const q of s.questions) expect(['age', 'gender', 'social_category', 'is_minority']).not.toContain(q.key);
    await api().post(`/applications/${groupApplication}/choice`, { path: 'scheme', schemeId: 'shg-bank-linkage' }, leader.cookie).expect(200);

    // The group's documents: its resolution (Phase 3 upload) and a photo of its books (Phase 2 supporting proof).
    const docs = (await api().get(`/applications/${groupApplication}/documents`, leader.cookie).expect(200)).body;
    expect(docs.checklist.map((i: { id: string; required: boolean }) => [i.id, i.required])).toEqual([
      ['group_resolution', true],
      ['members_kyc', false],
      ['bank_records', true],
      ['scheme_documents', false],
    ]);
    const resolution = await upload(`/applications/${groupApplication}/documents`, leader.cookie, { kind: 'group_resolution' }, testPng(800, 600, { kind: 'group_resolution', name: '' }, seed++)).expect(201);
    expect(resolution.body.document.status).toBe('accepted');
    await upload(`/applications/${groupApplication}/income/documents`, leader.cookie, { kind: 'photo', photoKind: 'shg_book' }, testPng(900, 700, undefined, seed++), 'book.png').expect(201);

    const file = (await api().get(`/applications/${groupApplication}/file`, leader.cookie).expect(200)).body;
    expect(file.missing).toEqual([]);
    const groupSection = file.sections.find((s: { id: string }) => s.id === 'group');
    expect(groupSection.fields.find((f: { label: { en: string } }) => f.label.en === 'Members').value.en).toBe('Kavya (Leader), Shanta (Treasurer), Gowri (Member)');
    expect(JSON.stringify(file)).not.toContain(leader.id);

    // A bank branch in Kolar takes SHG loans.
    await api().post('/desk/admin/organisations', { kind: 'lender', code: `demo-rural-kolar-${suffix}`, name: 'Demo Rural Bank, Kolar', district: 'kolar' }, admin.cookie).expect(201);
    await api().post('/desk/admin/routes', { routeKey: 'shg-bank-linkage', district: 'kolar', organisationCode: `demo-rural-kolar-${suffix}` }, admin.cookie).expect(200);
    await api().post(`/applications/${groupApplication}/file/approve`, { digest: file.digest }, leader.cookie).expect(200);
    const sent = (await api().post(`/applications/${groupApplication}/file/send`, {}, leader.cookie).expect(200)).body;
    expect(sent.sentTo).toMatchObject({ name: 'Demo Rural Bank, Kolar', desk: 'lender' });

    // The history log names the leader as the actor and the group as the subject.
    const audit = await pool.query("select action, actor_id, details from audit_events where subject_id = $1 and action in ('application.started', 'file.approved', 'file.sent') order by id", [groupAccount]);
    expect(audit.rows.map((r) => r.action)).toEqual(['application.started', 'file.approved', 'file.sent']);
    for (const r of audit.rows) expect(r).toMatchObject({ actor_id: leader.id, details: expect.objectContaining({ actedAs: 'group_leader' }) });
    const assisted = await pool.query('select actor_id, actor_kind from assisted_applications where application_id = $1', [groupApplication]);
    expect(assisted.rows).toEqual([{ actor_id: leader.id, actor_kind: 'group_leader' }]);

    // Stopping: back to her own account.
    const stopped = await api().post('/acting/stop', {}, leader.cookie).expect(200);
    leader.cookie = sessionCookie(stopped);
    expect((await api().get('/me', leader.cookie).expect(200)).body.user.id).toBe(leader.id);
    expect((await api().get('/applications/current', leader.cookie).expect(200)).body.current).toBeNull();
  });

  it('a helper at a cyber café completes an application for a vendor, with his yes by a code', async () => {
    const signedIn = await signInWithPhone(app, helperPhone);
    helper = { cookie: signedIn.cookie, id: signedIn.body.user.id };
    expect(signedIn.body.user.role).toBe('helper');
    await agree(helper.cookie);
    // Only helpers.
    await api().get('/helpers/clients', leader.cookie).expect(403);

    vendorPhone = randomPhone();
    const sent = (await api().post('/helpers/clients', { phone: vendorPhone }, helper.cookie).expect(202)).body;
    // Before his yes the helper sees nothing of him.
    expect((await api().get('/helpers/clients', helper.cookie).expect(200)).body).toEqual({ clients: [], pending: [] });
    // The code is only for saying yes to this helper: it can't sign him in.
    await api().post('/auth/phone/verify', { phone: vendorPhone, code: sent.devCode }).expect(401);
    const linked = (await api().post('/helpers/clients/verify', { phone: vendorPhone, code: sent.devCode, name: 'Ravi Kumar', language: 'kn' }, helper.cookie).expect(200)).body;
    expect(linked.isNew).toBe(true);
    vendorId = linked.applicantId;
    const clients = (await api().get('/helpers/clients', helper.cookie).expect(200)).body.clients;
    expect(clients).toMatchObject([{ linkId: linked.linkId, kind: 'person', name: 'Ravi Kumar', phone: `••••••${vendorPhone.slice(-4)}`, summary: null }]);

    const acted = await api().post(`/helpers/clients/${linked.linkId}/act`, {}, helper.cookie).expect(200);
    helperActing = sessionCookie(acted);
    // Acting gives the browser a new session: the helper's own pages work on it too.
    helper.cookie = helperActing;
    vendorApplication = (await api().post('/applications', {}, helperActing).expect(200)).body.application.id;
    await interview(vendorApplication, helperActing, vendorAnswers);
    const results = (await api().get(`/applications/${vendorApplication}/results`, helperActing).expect(200)).body;
    expect(results.schemes.find((s: { schemeId: string }) => s.schemeId === 'pm-svanidhi').status).not.toBe('not_eligible');
    await api().post(`/applications/${vendorApplication}/choice`, { path: 'scheme', schemeId: 'pm-svanidhi' }, helperActing).expect(200);
    await upload(`/applications/${vendorApplication}/documents`, helperActing, { kind: 'aadhaar', masked: 'true' }, testPng(800, 600, { kind: 'aadhaar', name: 'Ravi Kumar', aadhaar: coveredAadhaar(testAadhaar('45678901234')) }, seed++)).expect(201);
    // PM SVANidhi needs his bank records too: the file can't be approved until the income proof is in.
    expect((await api().get(`/applications/${vendorApplication}/file`, helperActing).expect(200)).body.missing).toEqual(['bank_records']);
    await upload(`/applications/${vendorApplication}/income/documents`, helperActing, { kind: 'statement' }, canaraCsv(tailorFixture()), 'canara.csv').expect(201);
    const file = (await api().get(`/applications/${vendorApplication}/file`, helperActing).expect(200)).body;
    expect(file.missing).toEqual([]);
    await api().post('/desk/admin/organisations', { kind: 'lender', code: `demo-mandya-${suffix}`, name: 'Demo Bank, Mandya', district: 'mandya' }, admin.cookie).expect(201);
    await api().post('/desk/admin/routes', { routeKey: 'pm-svanidhi', district: 'mandya', organisationCode: `demo-mandya-${suffix}` }, admin.cookie).expect(200);
    await api().post(`/applications/${vendorApplication}/file/approve`, { digest: file.digest }, helperActing).expect(200);
    // A helper can't send on the approval alone: the applicant says yes to this send with a code sent to his phone.
    expect((await api().post(`/applications/${vendorApplication}/file/send`, {}, helperActing).expect(403)).body.message).toBe('applicant-code-required');
    const sendCode = (await api().post(`/applications/${vendorApplication}/file/send-code`, {}, helperActing).expect(200)).body;
    expect(sendCode.sent).toBe(true);
    const wrong = sendCode.devCode === '000000' ? '111111' : '000000';
    await api().post(`/applications/${vendorApplication}/file/send`, { code: wrong }, helperActing).expect(401);
    // The code is only for sending this file: it can't sign him in.
    await api().post('/auth/phone/verify', { phone: vendorPhone, code: sendCode.devCode }).expect(401);
    expect((await api().post(`/applications/${vendorApplication}/file/send`, { code: sendCode.devCode }, helperActing).expect(200)).body.sentTo).toMatchObject({ name: 'Demo Bank, Mandya' });

    // Marked as helper-made, and the log shows the helper acted for him.
    expect((await pool.query('select actor_id, actor_kind from assisted_applications where application_id = $1', [vendorApplication])).rows).toEqual([{ actor_id: helper.id, actor_kind: 'helper' }]);
    const sentEvent = await pool.query("select actor_id, details from audit_events where subject_id = $1 and action = 'file.sent'", [vendorId]);
    expect(sentEvent.rows).toEqual([{ actor_id: helper.id, details: expect.objectContaining({ actedAs: 'helper', applicationId: vendorApplication }) }]);
    // The helper's own pages still work while acting.
    expect((await api().get('/helpers/clients', helperActing).expect(200)).body.clients[0].summary).toMatchObject({ applicationId: vendorApplication, fileStatus: 'received' });
  });

  it('the federation sees both, stuck ones first, and only its own alerts', async () => {
    // The group's file has waited on the bank for days: the agent has raised a stuck alert for a helper (Phase 5).
    const task = await pool.query(
      "insert into agent_tasks (application_id, kind, key, waiting_on, step, opened_at, progress_at, step_at) values ($1, 'lender_reply', $2, 'lender', 'escalated', now() - interval '9 days', now() - interval '9 days', now()) returning id",
      [groupApplication, `lender_reply:${randomUUID()}`],
    );
    await pool.query("insert into agent_alerts (application_id, task_id, audience, reason, waiting_on, created_at) values ($1, $2, 'helper', 'lender_reply', 'lender', now())", [groupApplication, task.rows[0].id]);

    const overview = (await api().get('/federation/overview', federation.cookie).expect(200)).body;
    expect(overview.federation.code).toBe(federationCode);
    expect(overview.counts).toEqual({ groups: 1, people: 1, stuck: 1, sent: 2 });
    expect(overview.items.map((i: { kind: string; name: string }) => [i.kind, i.name])).toEqual([
      ['group', `Lakshmi SHG ${suffix}`],
      ['person', 'Ravi Kumar'],
    ]);
    expect(overview.items[0]).toMatchObject({ members: 3, leaderName: null, summary: { stuck: true, fileStatus: 'received', alerts: [{ reason: 'lender_reply', daysWaiting: 9 }] } });
    expect(overview.items[1]).toMatchObject({ helperName: 'Manju (Sri Cyber Centre)', district: 'mandya', summary: { stuck: false, fileStatus: 'received' } });

    // Alerts go to the federation of the group, not to every federation or helper.
    const mine = (await api().get('/agent/alerts', federation.cookie).expect(200)).body.alerts;
    expect(mine.map((a: { applicationId: string }) => a.applicationId)).toContain(groupApplication);
    const otherFederation = await federationLogin();
    await api().post('/federation/admin/federations', { code: `other-${suffix}`, name: 'Other Okkoota' }, admin.cookie).expect(201);
    await api().post('/federation/admin/members', { email: otherFederation.email, federationCode: `other-${suffix}` }, admin.cookie).expect(200);
    expect((await api().get('/agent/alerts', otherFederation.cookie).expect(200)).body.alerts.map((a: { applicationId: string }) => a.applicationId)).not.toContain(groupApplication);
    expect((await api().get('/federation/overview', otherFederation.cookie).expect(200)).body.items).toEqual([]);
    // The cyber café helper is not linked to the group, so its alert is not theirs.
    expect((await api().get('/agent/alerts', helper.cookie).expect(200)).body.alerts.map((a: { applicationId: string }) => a.applicationId)).not.toContain(groupApplication);
    // Admins still see every helper alert.
    expect((await api().get('/agent/alerts', admin.cookie).expect(200)).body.alerts.map((a: { applicationId: string }) => a.applicationId)).toContain(groupApplication);
    // The federation can look at its group, but not act for it.
    expect((await api().get(`/groups/${groupId}`, federation.cookie).expect(200)).body.summary.stuck).toBe(true);
    await api().post(`/groups/${groupId}/act`, {}, federation.cookie).expect(404);
  });

  it('the leader lets the helper work on the group; then the helper sees its alert', async () => {
    await api().post(`/groups/${groupId}/helpers`, { phone: randomPhone() }, leader.cookie).expect(404);
    const view = (await api().post(`/groups/${groupId}/helpers`, { phone: helperPhone }, leader.cookie).expect(200)).body;
    expect(view.helpers).toMatchObject([{ name: 'Manju (Sri Cyber Centre)', status: 'active', method: 'own_device' }]);
    const clients = (await api().get('/helpers/clients', helper.cookie).expect(200)).body.clients;
    expect(clients.map((c: { kind: string }) => c.kind).sort()).toEqual(['group', 'person']);
    expect((await api().get('/agent/alerts', helper.cookie).expect(200)).body.alerts.map((a: { applicationId: string }) => a.applicationId)).toContain(groupApplication);
    const acted = await api().post(`/groups/${groupId}/act`, {}, helper.cookie).expect(200);
    expect(acted.body.acting).toEqual({ applicantId: groupAccount, as: 'helper' });
    helper.cookie = sessionCookie(acted);
    // The leader removes the helper: the helper stops seeing the group at once.
    await api().delete(`/groups/${groupId}/helpers/${view.helpers[0].id}`, leader.cookie).expect(200);
    await api().get('/applications/current', helper.cookie).expect(403);
    helper.cookie = sessionCookie(await api().post('/acting/stop', {}, helper.cookie).expect(200));
    expect((await api().get('/helpers/clients', helper.cookie).expect(200)).body.clients.map((c: { kind: string }) => c.kind)).toEqual(['person']);
  });

  it('the vendor sees his helper on his own phone, and can remove him; another person says yes on her own device', async () => {
    const vendor = await signInWithPhone(app, vendorPhone);
    expect(vendor.body.user.id).toBe(vendorId);
    const mine = (await api().get('/helpers/mine', vendor.cookie).expect(200)).body.helpers;
    expect(mine).toMatchObject([{ name: 'Manju (Sri Cyber Centre)', kind: 'cyber_cafe', status: 'active', method: 'otp' }]);
    // His own history shows the helper's steps.
    const history = (await api().get('/me/history', vendor.cookie).expect(200)).body.events;
    expect(history.some((e: { action: string; details: { actedAs?: string } }) => e.action === 'file.sent' && e.details.actedAs === 'helper')).toBe(true);

    await api().delete(`/helpers/mine/${mine[0].linkId}`, vendor.cookie).expect(200);
    expect((await api().get('/helpers/clients', helper.cookie).expect(200)).body.clients).toEqual([]);
    const back = await api().post(`/helpers/clients/${mine[0].linkId}/act`, {}, helper.cookie);
    expect(back.status).toBe(404);
    // The federation no longer sees him either.
    expect((await api().get('/federation/overview', federation.cookie).expect(200)).body.items.map((i: { kind: string }) => i.kind)).toEqual(['group']);

    // A tailor who already has an account: the helper's request waits for her yes on her own phone.
    const tailor = await signInWithPhone(app);
    await agree(tailor.cookie);
    await api().post('/helpers/clients', { phone: tailor.phone }, helper.cookie).expect(202);
    expect((await api().get('/helpers/clients', helper.cookie).expect(200)).body).toMatchObject({ clients: [], pending: [{ phone: `••••••${tailor.phone.slice(-4)}` }] });
    const pending = (await api().get('/helpers/mine', tailor.cookie).expect(200)).body.helpers;
    expect(pending).toMatchObject([{ status: 'pending' }]);
    await api().post(`/helpers/clients/${pending[0].linkId}/act`, {}, helper.cookie).expect(404);
    await api().post(`/helpers/mine/${pending[0].linkId}/approve`, {}, tailor.cookie).expect(200);
    expect((await api().get('/helpers/clients', helper.cookie).expect(200)).body.clients).toHaveLength(1);
    // Nobody else can approve or remove her helper.
    await api().post(`/helpers/mine/${pending[0].linkId}/approve`, {}, vendor.cookie).expect(404);
    await api().delete(`/helpers/mine/${pending[0].linkId}`, vendor.cookie).expect(404);
  });
});
