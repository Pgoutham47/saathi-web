import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Pool } from 'pg';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { CURRENT_NOTICE_VERSION } from '../src/consent/notice.js';
import { DOCUMENT_READER, type DocumentReader, type ReadResult } from '../src/documents/reader/reader.js';
import { client, signInWithPhone, WEB } from './support/app.js';
import { blankJpeg, coveredAadhaar, readTestLabel, testAadhaar, testPng } from './support/documents.js';
import { canaraCsv, tailorFixture } from './support/income-fixtures.js';
import { ensureCatalogLive } from './support/staff.js';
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

const NAME = 'Lakshmi Ramesh';
const AADHAAR = testAadhaar('34567890123');
const LAST4 = AADHAAR.slice(-4);

// The phase 3 "done when", through the API: the Kolar tailor uploads her documents, a wrong document is rejected
// with a clear reason, she reviews the full MUDRA application in Kannada and approves it. Nothing is sent without that yes.
describe('Documents and the application file', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  let storageDir: string;

  beforeAll(async () => {
    process.env.AGENT_MODE = 'scripted';
    storageDir = mkdtempSync(join(tmpdir(), 'saathi-docs-'));
    process.env.DOCUMENT_STORAGE_DIR = storageDir;
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    await ensureCatalogLive(pool);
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

  /** A tailor in Kolar who has finished the interview and chosen MUDRA, in Kannada. */
  async function tailorWithMudra(language = 'kn') {
    const api = client(app);
    const { cookie, body } = await signInWithPhone(app, undefined, language);
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language, ai: true }, cookie).expect(200);
    const id = (await api.post('/applications', {}, cookie).expect(200)).body.application.id as string;
    await api.post(`/applications/${id}/loans`, { lenderType: 'moneylender', amount: 40000, ratePercent: 3, ratePeriod: 'month' }, cookie).expect(201);
    await answerInterview(api, id, cookie, TAILOR);
    await api.get(`/applications/${id}/results`, cookie).expect(200);
    return { cookie, id, userId: body.user.id as string };
  }

  it('the Kolar tailor, in Kannada', async () => {
    const api = client(app);
    const { cookie, id, userId } = await tailorWithMudra('kn');

    // Documents come after the choice.
    await api.get(`/applications/${id}/documents`, cookie).expect(409);
    await api.post(`/applications/${id}/choice`, { path: 'scheme', schemeId: 'mudra' }, cookie).expect(200);

    // The checklist for MUDRA, ₹50,000 for a machine: no bank statement needed at this amount.
    let docs = (await api.get(`/applications/${id}/documents`, cookie).expect(200)).body;
    expect(docs.checklist.map((c: { id: string }) => c.id)).toEqual(['identity', 'address', 'photo', 'quotation']);
    expect(docs.checklist[0].label.kn).toBe('ಗುರುತಿನ ಪುರಾವೆ');
    expect(docs.complete).toBe(false);
    expect(docs.checkedBy).toBe('claude');

    // Her name is needed first, to check it against her documents.
    await upload(id, cookie, 'aadhaar', testPng(800, 600, { kind: 'aadhaar', name: NAME, aadhaar: AADHAAR })).expect(409);
    await api.patch('/me', { name: NAME }, cookie).expect(200);

    // A wrong document: an electricity bill uploaded as her Aadhaar card. Rejected, with the reason in Kannada.
    const wrong = (await upload(id, cookie, 'aadhaar', testPng(800, 600, { kind: 'address_proof', name: NAME }, 2)).expect(201)).body;
    expect(wrong.accepted).toBe(false);
    expect(wrong.reason.kn).toBe('ಇದು ನಿಮ್ಮ ಆಧಾರ್ ಕಾರ್ಡ್ ಅಲ್ಲ. ಇದು ಹೀಗೆ ಕಾಣುತ್ತಿದೆ: ವಿದ್ಯುತ್ ಬಿಲ್, ಪಡಿತರ ಚೀಟಿ ಅಥವಾ ಬಾಡಿಗೆ ಒಪ್ಪಂದ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಆಧಾರ್ ಕಾರ್ಡ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.');
    expect(wrong.reason.en).toContain('This is not your Aadhaar card');
    expect(wrong.checklist[0].status).toBe('rejected');
    expect(wrong.checklist[0].lastRejected.reason.kn).toBe(wrong.reason.kn);

    // A blank photo, a tiny photo, a file that isn't a picture, someone else's card: each with its own reason.
    expect((await upload(id, cookie, 'aadhaar', blankJpeg(), 'blank.jpg').expect(201)).body.reason.en).toContain('blank or blurred');
    expect((await upload(id, cookie, 'aadhaar', testPng(200, 150)).expect(201)).body.reason.en).toContain('too small');
    expect((await upload(id, cookie, 'aadhaar', Buffer.from('MZ not a photo'), 'card.png').expect(201)).body.reason.en).toContain('can’t be used');
    const other = (await upload(id, cookie, 'aadhaar', testPng(800, 600, { kind: 'aadhaar', name: 'Suresh Kumar', aadhaar: coveredAadhaar(testAadhaar()) }, 3)).expect(201)).body;
    expect(other.reason.en).toBe(`The name on this document (Suresh Kumar) does not match your name (${NAME}). Use your own document, or correct your name above if it is written differently.`);
    // A misread Aadhaar number (check digit wrong).
    const misread = AADHAAR.slice(0, 11) + String((Number(AADHAAR[11]) + 1) % 10);
    expect((await upload(id, cookie, 'aadhaar', testPng(800, 600, { kind: 'aadhaar', name: NAME, aadhaar: misread }, 4)).expect(201)).body.reason.en).toContain('last 4 digits');

    // Aadhaar copies keep only the last 4 digits (UIDAI, RBI KYC): the phone covers the first 8 before sending.
    // A photo sent without that step is refused outright, and one whose whole number still shows is not kept.
    const uncovered = testPng(800, 600, { kind: 'aadhaar', name: NAME, aadhaar: AADHAAR }, 6);
    const refused = await request(app.getHttpServer() as App)
      .post(`/applications/${id}/documents`)
      .set('Origin', WEB)
      .set('Sec-Fetch-Site', 'same-origin')
      .set('Cookie', cookie)
      .field('kind', 'aadhaar')
      .attach('file', uncovered, 'photo.png')
      .expect(400);
    expect(refused.body.message).toBe('aadhaar-mask-required');
    expect((await upload(id, cookie, 'aadhaar', uncovered).expect(201)).body.reason.en).toContain('The whole Aadhaar number can be seen');
    expect((await upload(id, cookie, 'aadhaar', Buffer.from('%PDF-1.7\n%e-Aadhaar'), 'aadhaar.pdf').expect(201)).body.reason.en).toContain('A PDF can’t be covered');

    // Her own Aadhaar: accepted, shown with the last 4 digits only. It ticks identity and address.
    const good = await upload(id, cookie, 'aadhaar', testPng(800, 600, { kind: 'aadhaar', name: 'LAKSHMI R', aadhaar: coveredAadhaar(AADHAAR) }, 5)).expect(201);
    expect(good.body.accepted).toBe(true);
    expect(good.body.document.aadhaar).toBe(`XXXX XXXX ${LAST4}`);
    expect(good.body.document.nameCheck).toBe('matched');
    expect(good.body.checklist.map((c: { status: string }) => c.status)).toEqual(['done', 'done', 'missing', 'missing']);
    expect(good.text).not.toContain(AADHAAR.slice(0, 8));
    // The same file again is not taken twice.
    expect((await upload(id, cookie, 'aadhaar', testPng(800, 600, { kind: 'aadhaar', name: 'LAKSHMI R', aadhaar: coveredAadhaar(AADHAAR) }, 5)).expect(201)).body.reason.en).toContain('already uploaded');

    // The full Aadhaar number is nowhere: not in the database, not in the history log, not in the stored files.
    const rows = await pool.query('select row_to_json(d)::text as t from documents d where user_id = $1', [userId]);
    expect(rows.rows.map((r: { t: string }) => r.t).join()).not.toContain(AADHAAR);
    const audit = await pool.query('select details::text as t from audit_events where subject_id = $1', [userId]);
    const auditText = audit.rows.map((r: { t: string }) => r.t).join();
    expect(auditText).not.toContain(AADHAAR);
    expect(auditText).not.toContain(NAME);
    const stored = readdirSync(storageDir);
    expect(stored).toHaveLength(1); // rejected files are not kept
    const onDisk = readFileSync(join(storageDir, stored[0]));
    expect(onDisk.includes(AADHAAR)).toBe(false);
    expect(onDisk.includes(Buffer.from('saathi-test'))).toBe(false); // encrypted, not the plain PNG

    // Not complete yet: nothing can be approved or sent.
    let file = (await api.get(`/applications/${id}/file`, cookie).expect(200)).body;
    expect(file.missing).toEqual(['photo', 'quotation']);
    expect(file.canApprove).toBe(false);
    await api.post(`/applications/${id}/file/approve`, { digest: file.digest }, cookie).expect(409);
    await api.post(`/applications/${id}/file/send`, {}, cookie).expect(409);

    await upload(id, cookie, 'photo', testPng(600, 800, { kind: 'photo' }, 6)).expect(201);
    docs = (await upload(id, cookie, 'quotation', testPng(800, 600, { kind: 'quotation' }, 7)).expect(201)).body;
    expect(docs.complete).toBe(true);

    // Udyam: a wrong number is refused; "not registered yet" is fine; then her number.
    const udyam = (await api.get(`/applications/${id}/udyam`, cookie).expect(200)).body;
    expect(udyam.guide.portal).toBe('https://udyamregistration.gov.in/');
    expect(udyam.guide.steps[0].kn).toBeTruthy();
    await api.put(`/applications/${id}/udyam`, { status: 'registered', number: 'UDYAM-12' }, cookie).expect(400);
    await api.put(`/applications/${id}/udyam`, { status: 'registered', number: 'udyam-kr-07-0012345' }, cookie).expect(200);

    // The full MUDRA application, in Kannada.
    file = (await api.get(`/applications/${id}/file`, cookie).expect(200)).body;
    expect(file.language).toBe('kn');
    expect(file.missing).toEqual([]);
    expect(file.canApprove).toBe(true);
    expect(file.approval).toBeNull();
    const all = JSON.stringify(file.sections);
    expect(all).toContain('ಪಿಎಂ ಮುದ್ರಾ ಸಾಲ');
    expect(all).toContain(`XXXX XXXX ${LAST4}`);
    expect(all).toContain('UDYAM-KR-07-0012345');
    expect(all).toContain('₹50,000');
    expect(all).toContain('ಕೋಲಾರ');
    expect(all).not.toContain(AADHAAR);
    // Income proof comes from the income step; until then the file says so.
    expect(file.sections.find((s: { id: string }) => s.id === 'income').fields[0].value.kn).toBe('ಆದಾಯ ಪುರಾವೆ ಇನ್ನೂ ಸೇರಿಸಿಲ್ಲ');
    // Read aloud, in Kannada.
    expect(file.readAloud[0]).toMatch(/^ನಿಮ್ಮ ಬಗ್ಗೆ\. ಹೆಸರು: Lakshmi Ramesh\./);

    // Approving needs the digest of the file she saw.
    await api.post(`/applications/${id}/file/approve`, { digest: '0'.repeat(64) }, cookie).expect(409);
    await api.post(`/applications/${id}/file/approve`, {}, cookie).expect(400);
    const approved = (await api.post(`/applications/${id}/file/approve`, { digest: file.digest }, cookie).expect(200)).body;
    expect(approved.approval.current).toBe(true);

    // She changes something after approving (a new quotation): the old yes no longer counts, so it can't be sent.
    const quotation = docs.documents.find((d: { kind: string; status: string }) => d.kind === 'quotation' && d.status === 'accepted');
    await api.delete(`/applications/${id}/documents/${quotation.id}`, cookie).expect(200);
    await upload(id, cookie, 'quotation', testPng(800, 600, { kind: 'quotation' }, 8)).expect(201);
    file = (await api.get(`/applications/${id}/file`, cookie).expect(200)).body;
    expect(file.approval.current).toBe(false);
    await api.post(`/applications/${id}/file/send`, {}, cookie).expect(409);

    // She adds her bank statement in the income step: the file now carries her income, and changes again.
    const before = file.digest;
    await request(app.getHttpServer() as App)
      .post(`/applications/${id}/income/documents`)
      .set('Origin', WEB)
      .set('Sec-Fetch-Site', 'same-origin')
      .set('Cookie', cookie)
      .field('kind', 'statement')
      .attach('file', canaraCsv(tailorFixture()), 'canara.csv')
      .expect(201);
    file = (await api.get(`/applications/${id}/file`, cookie).expect(200)).body;
    expect(file.incomeAdded).toBe(true);
    expect(file.digest).not.toBe(before);
    const income = file.sections.find((s: { id: string }) => s.id === 'income').fields;
    expect(income[0].label.kn).toBe('ತಿಂಗಳ ಆದಾಯ');
    expect(income[0].value.kn).toMatch(/^₹[\d,]+$/);
    expect(JSON.stringify(income)).not.toContain('ಆದಾಯ ಪುರಾವೆ ಇನ್ನೂ ಸೇರಿಸಿಲ್ಲ');

    // She reviews and approves again; now it can be sent, once.
    await api.post(`/applications/${id}/file/approve`, { digest: file.digest }, cookie).expect(200);
    const sent = (await api.post(`/applications/${id}/file/send`, {}, cookie).expect(200)).body;
    expect(sent.sentAt).toBeTruthy();
    await api.post(`/applications/${id}/file/send`, {}, cookie).expect(409);
    await api.post(`/applications/${id}/file/approve`, { digest: file.digest }, cookie).expect(409);

    // Steps for applying on JanSamarth with the same details.
    const portal = (await api.get(`/applications/${id}/portal`, cookie).expect(200)).body;
    expect(portal).toMatchObject({ portal: 'jansamarth', url: 'https://www.jansamarth.in/', approved: true });
    expect(portal.steps[0].kn).toContain('jansamarth.in');
    expect(JSON.stringify(portal.details)).toContain('UDYAM-KR-07-0012345');

    // Nobody else can see her documents or file.
    const stranger = await signInWithPhone(app);
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'en' }, stranger.cookie).expect(200);
    await api.get(`/applications/${id}/documents`, stranger.cookie).expect(404);
    await api.get(`/applications/${id}/file`, stranger.cookie).expect(404);
    await upload(id, stranger.cookie, 'photo', testPng(600, 800, { kind: 'photo' }, 9)).expect(404);

    // Her history shows each step.
    const history = (await api.get('/me/history', cookie).expect(200)).body.events.map((e: { action: string }) => e.action);
    expect(history).toEqual(expect.arrayContaining(['document.checked', 'document.removed', 'udyam.saved', 'file.approved', 'file.sent']));

    // Delete my data removes the documents, their files, the Udyam number and the approvals.
    await api.delete('/me', cookie).expect(200);
    const left = await pool.query(
      `select (select count(*) from documents where user_id = $1) as documents,
              (select count(*) from udyam_registrations where user_id = $1) as udyam,
              (select count(*) from application_approvals where user_id = $1) as approvals`,
      [userId],
    );
    expect(left.rows[0]).toEqual({ documents: '0', udyam: '0', approvals: '0' });
    expect(readdirSync(storageDir)).toHaveLength(0);
  });

  it('reads photos with AI only after the owner says yes to AI', async () => {
    const api = client(app);
    const { cookie, id } = await tailorWithMudra('en');
    await api.put('/consent/ai', { allow: false }, cookie).expect(200);
    await api.patch('/me', { name: NAME }, cookie).expect(200);
    await api.post(`/applications/${id}/choice`, { path: 'scheme', schemeId: 'mudra' }, cookie).expect(200);
    expect((await api.get(`/applications/${id}/documents`, cookie).expect(200)).body.checkedBy).toBe('none');
    // An electricity bill as her Aadhaar: the AI would reject it, but no photo goes to the AI, so only the file checks run.
    const unread = (await upload(id, cookie, 'aadhaar', testPng(800, 600, { kind: 'address_proof', name: NAME }, 7)).expect(201)).body;
    expect(unread.accepted).toBe(true);

    await api.put('/consent/ai', { allow: true }, cookie).expect(200);
    expect((await api.get(`/applications/${id}/documents`, cookie).expect(200)).body.checkedBy).toBe('claude');
    expect((await upload(id, cookie, 'aadhaar', testPng(800, 600, { kind: 'address_proof', name: NAME }, 8)).expect(201)).body.accepted).toBe(false);
  });

  it('a plain bank loan has its own checklist, and sending is refused without a yes', async () => {
    const api = client(app);
    const { cookie, id } = await tailorWithMudra('en');
    await api.post(`/applications/${id}/choice`, { path: 'bank_loan' }, cookie).expect(200);
    const docs = (await api.get(`/applications/${id}/documents`, cookie).expect(200)).body;
    expect(docs.checklist.map((c: { id: string }) => c.id)).toEqual(['identity', 'address', 'photo', 'pan', 'business_address', 'quotation', 'bank_records']);
    expect(docs.checklist.find((c: { id: string }) => c.id === 'bank_records').status).toBe('income_step');
    await api.post(`/applications/${id}/file/send`, {}, cookie).expect(409);
    const portal = (await api.get(`/applications/${id}/portal`, cookie).expect(200)).body;
    expect(portal.portal).toBe('bank');
    expect(portal.approved).toBe(false);
  });

  it('needs the current notice', async () => {
    const { cookie } = await signInWithPhone(app);
    await client(app).get(`/applications/00000000-0000-4000-8000-000000000000/documents`, cookie).expect(403);
  });
});
