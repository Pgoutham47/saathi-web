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
import { FileEventsBus, type FileEvent } from '../src/lending/file-events.bus.js';
import { FileStatusService } from '../src/lending/file-status.service.js';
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

const NAME = 'Lakshmi Ramesh';
const PASSWORD = 'e2e desk test password';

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

// The phase 4 "done when", through the API: a test branch officer in Kolar receives the tailor's MUDRA file, asks for one
// more document, gets it, approves the loan, and the tailor sees each step in Kannada. The dashboard shows 1 round and the days.
describe('Lender and agency side', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  let seed = 100;
  const events: FileEvent[] = [];

  beforeAll(async () => {
    process.env.AGENT_MODE = 'scripted';
    process.env.DOCUMENT_STORAGE_DIR = mkdtempSync(join(tmpdir(), 'saathi-desk-'));
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    await ensureCatalogLive(pool);
    // This test owns the routes it uses.
    await pool.query("delete from routing_rules where route_key in ('mudra', 'udyogini', '@agency', '@lender')");
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DOCUMENT_READER)
      .useValue(new FakeReader())
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: ['error'] });
    configureApp(app);
    await app.init();
    app.get(FileEventsBus).subscribe((e) => {
      events.push(e);
    });
  });
  afterAll(async () => {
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

    // Every required document, as the checklist asks for it.
    const docs = (await api.get(`/applications/${id}/documents`, cookie).expect(200)).body;
    for (const item of docs.checklist as { required: boolean; status: string; kinds: { kind: string }[] }[]) {
      if (!item.required || item.status !== 'missing') continue;
      const kind = item.kinds[0].kind;
      const label = kind === 'aadhaar' ? { kind, name: NAME, aadhaar: coveredAadhaar(testAadhaar('34567890123')) } : { kind, name: NAME };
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
    const sent = (await api.post(`/applications/${id}/file/send`, {}, cookie).expect(200)).body;
    return { cookie, id, userId: body.user.id as string, sent };
  }

  it('a Kolar branch officer receives the tailor’s MUDRA file, asks for one document, gets it and approves the loan', async () => {
    const api = client(app);
    const admin = await signInAdmin(app, pool);
    const suffix = randomUUID().slice(0, 8);

    // Set-up by an admin: the branch, its officer, and the route for MUDRA in Kolar.
    await api.post('/desk/admin/organisations', { kind: 'lender', code: `demo-kolar-${suffix}`, name: 'Demo Bank, Kolar branch', district: 'kolar' }, admin.cookie).expect(201);
    await api.post('/desk/admin/organisations', { kind: 'lender', code: `demo-mysuru-${suffix}`, name: 'Demo Bank, Mysuru branch', district: 'mysuru' }, admin.cookie).expect(201);
    await api.post('/desk/admin/organisations', { kind: 'lender', code: `demo-kolar-${suffix}`, name: 'Again', district: 'kolar' }, admin.cookie).expect(409);
    await api.post('/desk/admin/organisations', { kind: 'lender', code: 'x-bad', name: 'Nowhere', district: 'atlantis' }, admin.cookie).expect(400);
    await api.post('/desk/admin/routes', { routeKey: 'mudra', district: 'kolar', organisationCode: `demo-kolar-${suffix}` }, admin.cookie).expect(200);
    const officer = await staff('lender');
    const other = await staff('lender');
    const agencyOfficer = await staff('agency');
    // An officer without a branch sees nothing; a lender can't be put in an agency office's place by mistake.
    await api.get('/desk/files', officer.cookie).expect(403);
    await api.post('/desk/admin/members', { email: officer.email, organisationCode: `demo-kolar-${suffix}` }, admin.cookie).expect(200);
    await api.post('/desk/admin/members', { email: other.email, organisationCode: `demo-mysuru-${suffix}` }, admin.cookie).expect(200);
    await api.post('/desk/admin/members', { email: agencyOfficer.email, organisationCode: `demo-kolar-${suffix}` }, admin.cookie).expect(409);
    await api.post('/desk/admin/routes', { routeKey: 'mudra', district: 'kolar', organisationCode: `demo-kolar-${suffix}` }, officer.cookie).expect(403);

    // The tailor sends her approved MUDRA file, in Kannada. It goes to the Kolar branch.
    const tailor = await sentFile('kn', 'kolar', 'mudra');
    expect(tailor.sent.sentTo).toEqual({ name: 'Demo Bank, Kolar branch', desk: 'lender' });
    let status = (await api.get(`/applications/${tailor.id}/status`, tailor.cookie).expect(200)).body;
    expect(status.sent).toBe(true);
    expect(status.status).toBe('received');
    expect(status.organisation.name).toBe('Demo Bank, Kolar branch');
    expect(status.steps.map((s: { type: string }) => s.type)).toEqual(['file.approved', 'file.received']);

    // The officer's inbox: the file, waiting on the officer.
    const inbox = (await api.get('/desk/files', officer.cookie).expect(200)).body;
    expect(inbox.organisation.name).toBe('Demo Bank, Kolar branch');
    const row = inbox.files.find((f: { applicantName: string; status: string }) => f.status === 'received' && f.applicantName === NAME);
    expect(row).toMatchObject({ schemeName: 'PM MUDRA loan', amount: 50000, district: 'kolar', waitingOn: 'officer', openRequests: 0 });
    const fileId = row.id as string;

    // Nobody else's desk can open it; an applicant can't use the desk at all.
    await api.get(`/desk/files/${fileId}`, other.cookie).expect(404);
    await api.get('/desk/files', tailor.cookie).expect(403);

    // The full file: what she approved, income with its trust level, the guarantee note, documents.
    // Opened twice at the same moment (two tabs, a double click), the first look is still one step in her history.
    const [firstLook] = await Promise.all([api.get(`/desk/files/${fileId}`, officer.cookie).expect(200), api.get(`/desk/files/${fileId}`, officer.cookie).expect(200)]);
    let file = firstLook.body;
    const opened = await pool.query("select count(*)::int as n from file_events where file_id = $1 and type = 'file.opened'", [fileId]);
    expect(opened.rows[0].n).toBe(1);
    expect(file.applicant.name).toBe(NAME);
    expect(file.applicant.language).toBe('kn');
    expect(JSON.stringify(file.sections)).toContain('PM MUDRA');
    expect(file.income.trust).toBeTruthy();
    expect(file.income.monthlyIncome).toBeGreaterThan(0);
    expect(file.income.reasons.length).toBeGreaterThan(0);
    expect(file.guarantee.scheme).toBe('CGFMU');
    expect(file.documents.length).toBeGreaterThan(0);
    expect(file.documents.find((d: { kind: string }) => d.kind === 'aadhaar').aadhaar).toMatch(/^XXXX XXXX \d{4}$/);
    expect(JSON.stringify(file)).not.toContain(testAadhaar('34567890123'));
    expect(file.can).toMatchObject({ ask: true, decide: true, loan: false });
    // The officer can look at a document.
    const photo = file.documents[0];
    const shown = await api.get(`/desk/files/${fileId}/documents/${photo.id}`, officer.cookie).expect(200);
    expect(shown.headers['content-type']).toBe(photo.mimeType);
    await api.get(`/desk/files/${fileId}/documents/${photo.id}`, other.cookie).expect(404);

    // One more document: her shop licence. One round.
    await api.post(`/desk/files/${fileId}/requests`, { items: [{ kind: 'document' }] }, officer.cookie).expect(400);
    file = (
      await api
        .post(`/desk/files/${fileId}/requests`, { items: [{ kind: 'document', documentKind: 'business_proof', note: 'Shop licence from the panchayat, please.' }] }, officer.cookie)
        .expect(200)
    ).body;
    expect(file.status).toBe('waiting_on_applicant');
    expect(file.requests).toHaveLength(1);
    expect(file.requests[0]).toMatchObject({ round: 1, status: 'open', documentLabel: 'Shop licence, vending certificate or trade licence' });

    // The tailor sees the request, in Kannada.
    status = (await api.get(`/applications/${tailor.id}/status`, tailor.cookie).expect(200)).body;
    expect(status.status).toBe('waiting_on_applicant');
    expect(status.openRequests).toHaveLength(1);
    const asked = status.openRequests[0];
    expect(asked.document.kn).toBe('ಅಂಗಡಿ ಪರವಾನಗಿ, ಮಾರಾಟ ಪ್ರಮಾಣಪತ್ರ ಅಥವಾ ವ್ಯಾಪಾರ ಪರವಾನಗಿ');
    expect(asked.note).toBe('Shop licence from the panchayat, please.');

    // A reply in words alone isn't enough for a document; a stranger can't reply.
    await api.post(`/applications/${tailor.id}/requests/${asked.id}/reply`, { text: 'I will bring it' }, tailor.cookie).expect(400);
    await api.post(`/applications/${tailor.id}/requests/${asked.id}/reply`, {}, tailor.cookie).expect(400);
    const stranger = await signInWithPhone(app);
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'en' }, stranger.cookie).expect(200);
    await api.post(`/applications/${tailor.id}/requests/${asked.id}/reply`, { text: 'x' }, stranger.cookie).expect(404);

    // She uploads it through the documents step (checked as always), then sends it as her reply.
    const uploaded = (await upload(tailor.id, tailor.cookie, 'business_proof', testPng(800, 600, { kind: 'business_proof', name: NAME }, seed++)).expect(201)).body;
    expect(uploaded.accepted).toBe(true);
    status = (
      await api.post(`/applications/${tailor.id}/requests/${asked.id}/reply`, { documentId: uploaded.document.id, text: 'ಇಲ್ಲಿದೆ' }, tailor.cookie).expect(200)
    ).body;
    expect(status.status).toBe('reply_received');
    expect(status.openRequests).toHaveLength(0);
    await api.post(`/applications/${tailor.id}/requests/${asked.id}/reply`, { documentId: uploaded.document.id }, tailor.cookie).expect(409);

    // The officer sees the reply and approves the loan, then records the money given.
    file = (await api.get(`/desk/files/${fileId}`, officer.cookie).expect(200)).body;
    expect(file.requests[0]).toMatchObject({ status: 'answered', replyText: 'ಇಲ್ಲಿದೆ', replyDocumentId: uploaded.document.id });
    expect(file.documents.some((d: { id: string }) => d.id === uploaded.document.id)).toBe(true);
    await api.post(`/desk/files/${fileId}/loan`, { amount: 50000, on: '2026-12-07' }, officer.cookie).expect(409);
    await api.post(`/desk/files/${fileId}/decision`, { decision: 'reject' }, officer.cookie).expect(400);
    file = (await api.post(`/desk/files/${fileId}/decision`, { decision: 'approve' }, officer.cookie).expect(200)).body;
    expect(file.status).toBe('approved');
    await api.post(`/desk/files/${fileId}/requests`, { items: [{ kind: 'question', note: 'Anything else?' }] }, officer.cookie).expect(409);
    const offerUrl = `/desk/files/${fileId}/offer`;
    const responseUrl = `/applications/${tailor.id}/offer/response`;
    const today = new Date().toISOString().slice(0, 10);
    const terms = { principal: 50000, annualRate: 12, deductedFees: 500, separateFees: 100, months: 12,
      instalment: 4500, finalInstalment: 4480, firstDue: '2099-02-01' };
    await api.post(`/desk/files/${fileId}/loan`, { amount: 50000, on: today }, officer.cookie).expect(409);
    await api.post(offerUrl, terms, other.cookie).expect(404);
    await api.post(offerUrl, { ...terms, deductedFees: terms.principal }, officer.cookie).expect(400);
    file = (await api.post(offerUrl, terms, officer.cookie).expect(200)).body;
    const original = file.offer.id;
    status = (await api.get(`/applications/${tailor.id}/status`, tailor.cookie).expect(200)).body;
    expect(status).toMatchObject({ status: 'offer_pending', offer: { id: original, terms, netReceived: 49500, repayments: 53980, totalCost: 4580 } });
    await api.post(responseUrl, { offerId: original, accept: true }, stranger.cookie).expect(404);
    await api.post(`/desk/files/${fileId}/loan`, { amount: 50000, on: today }, officer.cookie).expect(409);
    await api.post(responseUrl, { offerId: original, accept: false }, tailor.cookie).expect(200);
    file = (await api.post(offerUrl, { ...terms, separateFees: 0 }, officer.cookie).expect(200)).body;
    await api.post(responseUrl, { offerId: original, accept: true }, tailor.cookie).expect(409);
    const response = (await api.post(responseUrl, { offerId: file.offer.id, accept: true }, tailor.cookie).expect(200)).body;
    expect(response).toMatchObject({ status: 'offer_accepted', offer: { id: file.offer.id, accepted: true, totalCost: 4480 } });
    await api.post(responseUrl, { offerId: file.offer.id, accept: false }, tailor.cookie).expect(409);
    await api.post(`/desk/files/${fileId}/loan`, { amount: 49500, on: today }, officer.cookie).expect(409);
    await api.post(`/desk/files/${fileId}/loan`, { amount: 50000, on: '2999-01-01' }, officer.cookie).expect(400);
    await api.post(`/desk/files/${fileId}/loan`, { amount: 50000, on: '2020-01-01' }, officer.cookie).expect(400);
    // Phase 8: the file shows the last 4 digits of the phone; the full number is a separate, recorded look.
    expect(file.applicant.phone).toMatch(/^••••••\d{4}$/);
    const phone = (await api.get(`/desk/files/${fileId}/phone`, officer.cookie).expect(200)).body.phone;
    expect(phone).toMatch(/^\+91\d{10}$/);
    await api.get(`/desk/files/${fileId}/phone`, other.cookie).expect(404);
    file = (await api.post(`/desk/files/${fileId}/loan`, { amount: 50000, on: today }, officer.cookie).expect(200)).body;
    expect(file.status).toBe('loan_given');
    expect(file.loan).toEqual({ amount: 50000, on: today });

    // The tailor sees each step.
    status = (await api.get(`/applications/${tailor.id}/status`, tailor.cookie).expect(200)).body;
    expect(status.steps.map((s: { type: string }) => s.type)).toEqual(['file.approved', 'file.received', 'request.asked', 'request.answered', 'decision.approved', 'offer.published', 'offer.declined', 'offer.published', 'offer.accepted', 'loan.given']);
    expect(status.steps[2].request.document.kn).toBe(asked.document.kn);
    expect(status.decision.loanAmount).toBe(50000);

    // "Following the money": 1 round, and the days taken.
    const dashboard = (await api.get('/desk/files', officer.cookie).expect(200)).body;
    const done = dashboard.files.find((f: { id: string }) => f.id === fileId);
    expect(done.figures.rounds).toBe(1);
    expect(done.figures.roundDays).toHaveLength(1);
    expect(done.figures.daysToDecision).toBeGreaterThanOrEqual(0);
    expect(dashboard.totals).toMatchObject({ files: 1, decided: 1, totalRounds: 1, averageRounds: 1 });
    expect(dashboard.totals.averageDaysToDecision).toBeGreaterThanOrEqual(0);

    // Repayment: not without her yes, and not before 3 months.
    await api.post(`/desk/files/${fileId}/repayment`, { months: 3, outcome: 'on_time' }, officer.cookie).expect(409);
    status = (await api.put(`/applications/${tailor.id}/repayment-consent`, { given: true }, tailor.cookie).expect(200)).body;
    expect(status.repaymentConsent.given).toBe(true);
    const notDue = await api.post(`/desk/files/${fileId}/repayment`, { months: 3, outcome: 'on_time' }, officer.cookie).expect(409);
    expect(notDue.body.message).toBe('checkpoint-not-due');
    await pool.query("update lending_files set loan_given_on = to_char(now() - interval '4 months', 'YYYY-MM-DD') where id = $1", [fileId]);
    file = (await api.post(`/desk/files/${fileId}/repayment`, { months: 3, outcome: 'on_time' }, officer.cookie).expect(200)).body;
    expect(file.repayment.records).toEqual([expect.objectContaining({ months: 3, outcome: 'on_time' })]);
    await api.post(`/desk/files/${fileId}/repayment`, { months: 3, outcome: 'late' }, officer.cookie).expect(409);
    await api.post(`/desk/files/${fileId}/repayment`, { months: 6, outcome: 'on_time' }, officer.cookie).expect(409);
    // She can withdraw her yes; then nothing more is recorded.
    await api.put(`/applications/${tailor.id}/repayment-consent`, { given: false }, tailor.cookie).expect(200);
    await pool.query("update lending_files set loan_given_on = to_char(now() - interval '7 months', 'YYYY-MM-DD') where id = $1", [fileId]);
    await api.post(`/desk/files/${fileId}/repayment`, { months: 6, outcome: 'on_time' }, officer.cookie).expect(409);

    // The contract for the agent (Phase 5): events as they happen, and the service methods.
    const mine = events.filter((e) => e.applicationId === tailor.id).map((e) => e.type);
    expect(mine).toEqual([
      'file.received',
      'file.opened',
      'request.asked',
      'request.answered',
      'decision.approved',
      'offer.published',
      'offer.declined',
      'offer.published',
      'offer.accepted',
      'loan.given',
      'repayment.consent-given',
      'repayment.recorded',
      'repayment.consent-withdrawn',
    ]);
    const statusService = app.get(FileStatusService);
    const summary = await statusService.fileFor(tailor.id);
    expect(summary).toMatchObject({ status: 'loan_given', desk: 'lender', schemeId: 'mudra', openRequests: [] });
    expect(summary!.figures.rounds).toBe(1);
    expect((await statusService.timelineFor(tailor.id)).map((s) => s.type)).toContain('request.answered');
    expect((await statusService.waitingFiles({ olderThanDays: 0 })).some((w) => w.applicationId === tailor.id)).toBe(false);

    // Her history shows what the bank did with her file, with no names in the log.
    const history = (await api.get('/me/history', tailor.cookie).expect(200)).body.events.map((e: { action: string }) => e.action);
    expect(history).toEqual(expect.arrayContaining(['file.sent', 'desk.document-viewed', 'desk.request-asked', 'request.answered', 'desk.decision-recorded', 'desk.loan-given']));
    const audit = await pool.query('select details::text as t from audit_events where subject_id = $1', [tailor.userId]);
    expect(audit.rows.map((r: { t: string }) => r.t).join()).not.toContain(NAME);
    const steps = await pool.query('select details::text as t from file_events where application_id = $1', [tailor.id]);
    expect(steps.rows.map((r: { t: string | null }) => r.t ?? '').join()).not.toContain(NAME);

    // Delete my data removes the sent file and its steps too.
    await api.delete('/me', tailor.cookie).expect(200);
    const left = await pool.query('select (select count(*) from lending_files where applicant_id = $1) as files, (select count(*) from file_events where application_id = $2) as steps', [tailor.userId, tailor.id]);
    expect(left.rows[0]).toEqual({ files: '0', steps: '0' });
  });

  it('an agency scheme with no route waits, then reaches the agency office, which records the subsidy', async () => {
    const api = client(app);
    const admin = await signInAdmin(app, pool);
    const suffix = randomUUID().slice(0, 8);

    // Udyogini (Karnataka Women Development Corporation) goes to an agency; nothing is set up for it yet, so the file waits as "unrouted".
    const tailor = await sentFile('hi', 'chikkaballapur', 'udyogini');
    expect(tailor.sent.sentTo).toBeNull();
    let status = (await api.get(`/applications/${tailor.id}/status`, tailor.cookie).expect(200)).body;
    expect(status.status).toBe('unrouted');
    // The applicant is told plainly that no office has it yet, not just "sent".
    expect((await api.get(`/applications/${tailor.id}/file`, tailor.cookie).expect(200)).body.waitingForOffice).toBe(true);
    expect((await app.get(FileStatusService).waitingFiles({ olderThanDays: 0 })).find((w) => w.applicationId === tailor.id)?.waitingOn).toBe('admin');
    const setup = (await api.get('/desk/admin/organisations', admin.cookie).expect(200)).body;
    expect(setup.unrouted.length).toBeGreaterThan(0);

    // An admin adds the corporation's office and the default agency route for the district; the file moves on.
    await api.post('/desk/admin/organisations', { kind: 'agency', code: `kswdc-ckb-${suffix}`, name: 'Women Development Corporation, Chikkaballapur', district: 'chikkaballapur' }, admin.cookie).expect(201);
    const routed = (await api.post('/desk/admin/routes', { routeKey: '@agency', district: 'chikkaballapur', organisationCode: `kswdc-ckb-${suffix}` }, admin.cookie).expect(200)).body;
    expect(routed.routed).toBeGreaterThanOrEqual(1);
    expect((await api.get(`/applications/${tailor.id}/file`, tailor.cookie).expect(200)).body.waitingForOffice).toBe(false);
    const officer = await staff('agency');
    await api.post('/desk/admin/members', { email: officer.email, organisationCode: `kswdc-ckb-${suffix}` }, admin.cookie).expect(200);

    const inbox = (await api.get('/desk/files', officer.cookie).expect(200)).body;
    expect(inbox.files).toHaveLength(1);
    const fileId = inbox.files[0].id as string;
    let file = (await api.get(`/desk/files/${fileId}`, officer.cookie).expect(200)).body;
    expect(file.desk).toBe('agency');
    expect(file.guarantee).toBeNull();
    expect(file.can).toMatchObject({ ask: true, decide: true, loan: false, subsidy_approve: false });

    // Approve, then subsidy approved and released (an agency can't record a bank loan).
    await api.post(`/desk/files/${fileId}/decision`, { decision: 'approve' }, officer.cookie).expect(200);
    await api.post(`/desk/files/${fileId}/loan`, { amount: 50000, on: '2026-12-01' }, officer.cookie).expect(409);
    await api.post(`/desk/files/${fileId}/subsidy`, { stage: 'released', on: '2026-12-01' }, officer.cookie).expect(409);
    await api.post(`/desk/files/${fileId}/subsidy`, { stage: 'approved', on: '2026-12-01' }, officer.cookie).expect(400);
    // Phase 8: no date before the file reached the office (a backdated date would fake the repayment checkpoints).
    const today = new Date().toISOString().slice(0, 10);
    await api.post(`/desk/files/${fileId}/subsidy`, { stage: 'approved', amount: 12500, on: '2020-01-01' }, officer.cookie).expect(400);
    await api.post(`/desk/files/${fileId}/subsidy`, { stage: 'approved', amount: 12500, on: today }, officer.cookie).expect(200);
    file = (await api.post(`/desk/files/${fileId}/subsidy`, { stage: 'released', on: today }, officer.cookie).expect(200)).body;
    expect(file.status).toBe('subsidy_released');
    expect(file.subsidy).toEqual({ amount: 12500, approvedOn: today, releasedOn: today });

    status = (await api.get(`/applications/${tailor.id}/status`, tailor.cookie).expect(200)).body;
    expect(status.steps.map((s: { type: string }) => s.type)).toEqual(['file.approved', 'file.unrouted', 'file.received', 'decision.approved', 'subsidy.approved', 'subsidy.released']);
    expect(status.decision.subsidyAmount).toBe(12500);
  });

  it('a rejection carries its reason to the applicant', async () => {
    const api = client(app);
    const admin = await signInAdmin(app, pool);
    const suffix = randomUUID().slice(0, 8);
    await api.post('/desk/admin/organisations', { kind: 'lender', code: `bank-any-${suffix}`, name: 'Any district bank', district: null }, admin.cookie).expect(201);
    await api.post('/desk/admin/routes', { routeKey: '@lender', district: null, organisationCode: `bank-any-${suffix}` }, admin.cookie).expect(200);
    const officer = await staff('lender');
    await api.post('/desk/admin/members', { email: officer.email, organisationCode: `bank-any-${suffix}` }, admin.cookie).expect(200);

    // MUDRA in Udupi: no MUDRA rule there, so the lender default takes it.
    const tailor = await sentFile('en', 'udupi', 'mudra');
    expect(tailor.sent.sentTo.name).toBe('Any district bank');
    const fileId = (await api.get('/desk/files', officer.cookie).expect(200)).body.files[0].id as string;
    await api.post(`/desk/files/${fileId}/decision`, { decision: 'reject', reason: 'not_a_reason' }, officer.cookie).expect(400);
    await api.post(`/desk/files/${fileId}/decision`, { decision: 'reject', reason: 'existing_loans', note: 'Too many loans running now.' }, officer.cookie).expect(200);
    await api.post(`/desk/files/${fileId}/decision`, { decision: 'approve' }, officer.cookie).expect(409);
    const status = (await api.get(`/applications/${tailor.id}/status`, tailor.cookie).expect(200)).body;
    expect(status.status).toBe('rejected');
    expect(status.decision).toMatchObject({ rejectionReason: 'existing_loans', rejectionNote: 'Too many loans running now.' });
    const summary = await app.get(FileStatusService).fileFor(tailor.id);
    expect(summary!.rejection).toEqual({ reason: 'existing_loans', note: 'Too many loans running now.' });
    expect(summary!.figures.rounds).toBe(0);
    // The sent file's choice can't change, even after a "no": the next option starts a new application.
    await api.post(`/applications/${tailor.id}/choice`, { path: 'bank_loan' }, tailor.cookie).expect(409);
    expect((await api.get(`/applications/${tailor.id}/file`, tailor.cookie).expect(200)).body.sentAt).not.toBeNull();
  });

  it('before sending, the status says so', async () => {
    const api = client(app);
    const { cookie } = await signInWithPhone(app);
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'en', ai: true }, cookie).expect(200);
    const id = (await api.post('/applications', {}, cookie).expect(200)).body.application.id as string;
    expect((await api.get(`/applications/${id}/status`, cookie).expect(200)).body).toEqual({ applicationId: id, sent: false });
    await api.put(`/applications/${id}/repayment-consent`, { given: true }, cookie).expect(409);
  });
});
