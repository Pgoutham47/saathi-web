import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Pool } from 'pg';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { CURRENT_NOTICE_VERSION } from '../src/consent/notice.js';
import { client, signInWithPhone, startApp, WEB } from './support/app.js';
import { canaraCsv, canaraPassbookPdf, money, phonepeAppPdf, phonepeCsv, sbiPdf, tailorFixture, TAILOR } from './support/income-fixtures.js';
import { makeTestSigner } from './support/income-pdf.js';

/** A 1×1 PNG, standing in for a photo of an SHG book. */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

// The phase 2 "done when", through the API: a real-format e-statement gives the right monthly income, weakest month
// and trust level; an edited copy of the same statement is caught; a statement with money going round is flagged.
describe('Proof of income', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  const signer = makeTestSigner('State Bank of India');
  const fx = tailorFixture();

  beforeAll(async () => {
    process.env.AGENT_MODE = 'scripted';
    // The test certifying authority stands in for India's CCA root.
    const certs = join(tmpdir(), `saathi-test-ca-${process.pid}.pem`);
    writeFileSync(certs, signer.ca.pem);
    process.env.INCOME_TRUSTED_CERTS = certs;
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    app = await startApp();
  });
  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  async function applicant(name: string | null = TAILOR.applicantName) {
    const api = client(app);
    const { cookie, body } = await signInWithPhone(app, undefined, 'kn');
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'kn' }, cookie).expect(200);
    if (name) await api.patch('/me', { name }, cookie).expect(200);
    const started = await api.post('/applications', {}, cookie).expect(200);
    return { cookie, userId: body.user.id as string, id: started.body.application.id as string };
  }

  function upload(id: string, cookie: string, file: Buffer, fileName: string, fields: Record<string, string> = { kind: 'statement' }) {
    let req = request(app.getHttpServer() as App)
      .post(`/applications/${id}/income/documents`)
      .set('Origin', WEB)
      .set('Sec-Fetch-Site', 'same-origin')
      .set('Cookie', cookie);
    for (const [k, v] of Object.entries(fields)) req = req.field(k, v);
    return req.attach('file', file, fileName);
  }

  it("reads Canara's e-passbook PDF and the PhonePe app's own statement", async () => {
    const { cookie, id } = await applicant();
    const bank = await upload(id, cookie, canaraPassbookPdf(fx), 'e-Passbook.pdf', { kind: 'statement', passbookLast4: TAILOR.last4 }).expect(201);
    expect(bank.body.documents[0]).toMatchObject({ kind: 'bank_statement', format: 'canara-pdf', institution: 'Canara Bank', accountLast4: TAILOR.last4 });
    expect(bank.body.summary.monthlyIncome).toBe(fx.expected.monthlyIncome);

    const upi = await upload(id, cookie, phonepeAppPdf(fx), 'PhonePe_Statement.pdf').expect(201);
    const upiDoc = upi.body.documents.find((d: { kind: string }) => d.kind === 'upi_statement');
    expect(upiDoc).toMatchObject({ format: 'phonepe-app-pdf', institution: 'PhonePe' });
    expect(upiDoc.checks.find((c: { id: string }) => c.id === 'upi_match')).toMatchObject({ result: 'pass' });
  });

  it('needs the notice agreed and the application to be yours', async () => {
    const { cookie, id } = await applicant();
    const other = await applicant();
    await client(app).get(`/applications/${id}/income`, other.cookie).expect(404);
    await upload(id, other.cookie, canaraCsv(fx), 'canara.csv').expect(404);
    await client(app).post('/consent/withdraw', {}, cookie).expect(200);
    await client(app).get(`/applications/${id}/income`, cookie).expect(403);
  });

  it('a signed SBI e-statement: right monthly income, weakest month and high trust', async () => {
    const api = client(app);
    const { cookie, id, userId } = await applicant();

    const empty = (await api.get(`/applications/${id}/income`, cookie).expect(200)).body;
    expect(empty.summary.status).toBe('none');
    expect(empty.supported.map((s: { id: string }) => s.id)).toEqual(expect.arrayContaining(['sbi', 'canara', 'karnataka-bank', 'union', 'phonepe']));

    const signed = sbiPdf(fx, { signer });
    const res = await upload(id, cookie, signed, 'SBI statement.pdf', { kind: 'statement', passbookLast4: TAILOR.last4 }).expect(201);
    const { summary, documents } = res.body;
    expect(summary).toMatchObject({
      status: 'ready',
      trust: 'high',
      source: 'bank_statement',
      monthlyIncome: fx.expected.monthlyIncome,
      weakestMonth: fx.expected.weakestMonth,
      safeInstalment: null,
      safeLoanAmount: null,
    });
    const budget = await api.post(`/applications/${id}/income/expenses`, { amount: 28_900 }, cookie).expect(200);
    expect(budget.body.summary.safeInstalment).toBe(500);
    expect((await api.get(`/applications/${id}/income`, cookie)).body.summary.monthlyExpenses).toBe(28_900);
    expect(summary.reasons[0]).toMatchObject({ id: 'source_signed', tone: 'ok' });
    expect(summary.reasons[0].text.kn).toContain('ಡಿಜಿಟಲ್ ಸಹಿ');
    expect(documents[0]).toMatchObject({
      kind: 'bank_statement',
      status: 'read',
      format: 'sbi-pdf',
      institution: 'State Bank of India',
      accountLast4: TAILOR.last4,
      signature: { state: 'valid', chain: 'trusted' },
    });
    // Other people's names never leave the API.
    expect(JSON.stringify(res.body)).not.toContain('RAMESH');

    // The same file twice is refused.
    await upload(id, cookie, signed, 'again.pdf').expect(409);

    // The application file (phase 3) reads the same summary.
    const again = (await api.get(`/applications/${id}/income`, cookie).expect(200)).body;
    expect(again.summary.monthlyIncome).toBe(fx.expected.monthlyIncome);

    // A UPI app statement whose payments are all in the bank.
    const upi = await upload(id, cookie, phonepeCsv(fx), 'phonepe.csv').expect(201);
    const upiDoc = upi.body.documents.find((d: { kind: string }) => d.kind === 'upi_statement');
    expect(upiDoc.checks.find((c: { id: string }) => c.id === 'upi_match')).toMatchObject({ result: 'pass' });
    expect(upi.body.summary.reasons.map((r: { id: string }) => r.id)).toContain('upi_match_ok');

    // A photo of the SHG book, kept as supporting proof and shown back.
    const photo = await upload(id, cookie, PNG, 'shg-book.png', { kind: 'photo', photoKind: 'shg_book' }).expect(201);
    const photoDoc = photo.body.documents.find((d: { kind: string }) => d.kind === 'photo');
    expect(photoDoc).toMatchObject({ status: 'stored', photoKind: 'shg_book', mimeType: 'image/png' });
    const file = await api.get(`/applications/${id}/income/documents/${photoDoc.id}/file`, cookie).expect(200);
    expect(file.headers['content-type']).toBe('image/png');
    expect(Buffer.from(file.body).equals(PNG)).toBe(true);
    // Not a picture: refused.
    await upload(id, cookie, Buffer.from('not an image'), 'x.png', { kind: 'photo' }).expect(422);

    // Removing the UPI statement takes it out of the summary.
    await api.delete(`/applications/${id}/income/documents/${upiDoc.id}`, cookie).expect(200);

    // The history log has the steps, with ids only: no names, amounts or account numbers.
    const history = (await api.get('/me/history', cookie).expect(200)).body.events.map((e: { action: string }) => e.action);
    expect(history).toEqual(expect.arrayContaining(['income.document-added', 'income.checked', 'income.document-removed']));
    const audit = await pool.query("select details from audit_events where subject_id = $1 and action like 'income.%'", [userId]);
    const logged = JSON.stringify(audit.rows);
    expect(logged).not.toMatch(/LAKSHMI|6789|38333/);

    // Delete my data removes the files too.
    await api.delete('/me', cookie).expect(200);
    const left = await pool.query('select count(*) from income_documents where user_id = $1', [userId]);
    expect(left.rows[0].count).toBe('0');
  });

  it('an edited copy of the same statement is caught', async () => {
    const { cookie, id } = await applicant();
    const pdf = sbiPdf(fx, { signer });
    const original = money(fx.events.find((e) => e.kind === 'neft_in')!.amount);
    const edited = Buffer.from(pdf);
    edited.write(`(${original.replace('4', '9')}) Tj`, pdf.indexOf(`(${original}) Tj`, 0, 'latin1'), 'latin1');

    const { summary, documents } = (await upload(id, cookie, edited, 'statement.pdf').expect(201)).body;
    expect(documents[0].signature).toMatchObject({ state: 'invalid', problem: 'digest_mismatch' });
    expect(summary.trust).toBe('not_usable');
    expect(summary.safeInstalment).toBeNull();
    expect(summary.reasons.map((r: { id: string }) => r.id)).toEqual(expect.arrayContaining(['signature_broken', 'balances_broken']));
  });

  it('a statement with money going round is flagged', async () => {
    const { cookie, id } = await applicant();
    const round = tailorFixture({ roundTrip: true });
    const { summary } = (await upload(id, cookie, sbiPdf(round, { signer }), 'statement.pdf').expect(201)).body;
    const flagged = summary.reasons.find((r: { id: string }) => r.id === 'round_trip');
    expect(flagged).toMatchObject({ tone: 'warn', values: { count: 3, amount: 140000 } });
    expect(flagged.text.en).toContain('₹1,40,000');
    expect(summary.monthlyIncome).toBe(round.expected.monthlyIncome);
    expect(summary.trust).toBe('medium');
  });

  it('a bank we cannot read yet is named, and nothing is kept', async () => {
    const { cookie, id, userId } = await applicant();
    const text = 'Bank of Baroda\nAccount Holder : X\n\nTran Date,Narration,Withdrawal,Deposit,Balance\n01/06/2026,UPI/abc,,100.00,100.00\n';
    const res = await upload(id, cookie, Buffer.from(text), 'bob.csv').expect(422);
    expect(res.body).toMatchObject({ message: 'unsupported', institution: 'Bank of Baroda' });
    const kept = await pool.query('select count(*) from income_documents where user_id = $1', [userId]);
    expect(kept.rows[0].count).toBe('0');
    const audit = await pool.query("select details from audit_events where subject_id = $1 and action = 'income.unsupported'", [userId]);
    expect(audit.rows[0].details).toMatchObject({ institution: 'Bank of Baroda' });
  });
});
