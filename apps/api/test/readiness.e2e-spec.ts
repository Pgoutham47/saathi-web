import { PasswordHasher } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { CURRENT_NOTICE_VERSION } from '../src/consent/notice.js';
import { ReadinessService } from '../src/readiness/readiness.service.js';
import { ReportsService } from '../src/reports/reports.service.js';
import { generateFakeApplicants } from '../src/reports/seed/fake-data.js';
import { removeFakeData, writeFakeData } from '../src/reports/seed/write-fake-data.js';
import { client, sessionCookie, signInWithPhone, startApp } from './support/app.js';
import { signInAdmin } from './support/staff.js';

// Phase 7 "done when", through the API: every sent file shows a score with reasons, the fairness report runs on the fake
// test data, and the public page's data needs no sign-in. The fake data sits in 2024-25 so other test files' rows don't mix in.
describe('Readiness score, fairness and reports', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  let admin: { id: string; cookie: string };
  let seeded: { applicants: number; files: number };

  beforeAll(async () => {
    process.env.AGENT_MODE = 'scripted';
    process.env.FAIRNESS_JOB = 'off';
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    await removeFakeData(drizzle({ client: pool }));
    app = await startApp();
    admin = await signInAdmin(app, pool);
  });
  afterAll(async () => {
    await removeFakeData(drizzle({ client: pool }));
    await app.close();
    await pool.end();
  });

  it('says "not enough outcomes yet" before there are repayment records', async () => {
    const res = await client(app).get('/reports/calibration', admin.cookie).expect(200);
    expect(res.body).toMatchObject({ status: 'not_enough_outcomes', needed: 60 });
  });

  it('loads the fake test data', async () => {
    const people = generateFakeApplicants({ count: 900, seed: 11, until: new Date('2025-07-01T00:00:00Z'), months: 12 });
    seeded = await writeFakeData(drizzle({ client: pool }), people);
    expect(seeded.files).toBeGreaterThan(400);
  });

  it('gives every sent file a score with a reason for every input', async () => {
    const { rows } = await pool.query("select f.* from lending_files f join users u on u.id = f.applicant_id where u.name like 'FAKE-SEED %'");
    expect(rows.length).toBe(seeded.files);
    const readiness = app.get(ReadinessService);
    for (const row of rows) {
      const s = await readiness.forFile({ ...row, applicationId: row.application_id, approvalId: row.approval_id, applicantId: row.applicant_id, receivedAt: row.received_at });
      expect(s.calibrated).toBe(false);
      expect(s.parts).toHaveLength(7);
      expect(s.parts.every((p) => p.reason.en && p.reason.kn && p.reason.hi)).toBe(true);
    }
  });

  it('shows the score on the officer’s file view, only for their own branch’s files', async () => {
    const hash = await new PasswordHasher().hash('e2e readiness officer password');
    const email = `officer-${Date.now()}@saathi.test`;
    const { rows: officer } = await pool.query("insert into users (role, email, name, password_hash) values ('lender', $1, 'E2E Officer', $2) returning id", [email, hash]);
    const { rows: org } = await pool.query("select id from organisations where code = 'fake-seed-bank-kolar'");
    await pool.query('insert into staff_memberships (user_id, organisation_id) values ($1, $2)', [officer[0].id, org[0].id]);
    const cookie = sessionCookie(await client(app).post('/auth/staff/sign-in', { email, password: 'e2e readiness officer password' }).expect(200));

    const { rows: mine } = await pool.query('select id from lending_files where organisation_id = $1 limit 1', [org[0].id]);
    const res = await client(app).get(`/desk/files/${mine[0].id}/readiness`, cookie).expect(200);
    expect(res.body).toMatchObject({ calibrated: false, version: '2026-12-v1' });
    expect(res.body.label.en).toMatch(/not yet calibrated/i);
    expect(res.body.notADecision.kn.length).toBeGreaterThan(10);
    expect(res.body.parts.map((p: { id: string }) => p.id)).toContain('instalment_cover');

    const { rows: other } = await pool.query('select id from lending_files where organisation_id <> $1 limit 1', [org[0].id]);
    await client(app).get(`/desk/files/${other[0].id}/readiness`, cookie).expect(404);
    await client(app).get('/reports/overview', cookie).expect(403);
  });

  it('shows the applicant their own score before sending, with tips', async () => {
    const api = client(app);
    const { cookie, body } = await signInWithPhone(app, undefined, 'kn');
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'kn' }, cookie).expect(200);
    const userId = body.user.id as string;
    await pool.query('insert into profiles (user_id, facts) values ($1, $2)', [userId, JSON.stringify({ business_stage: 'running', business_age_years: 4, loan_amount: 60000, gender: 'female', district: 'kolar' })]);
    await pool.query("insert into existing_loans (user_id, lender_type, amount, rate_basis_points, rate_period) values ($1, 'moneylender', 20000, 300, 'month')", [userId]);
    const { rows } = await pool.query(`insert into applications (user_id, stage, choice) values ($1, 'chosen', '{"path":"bank_loan"}') returning id`, [userId]);

    const res = await api.get(`/applications/${rows[0].id}/readiness`, cookie).expect(200);
    expect(res.body.sent).toBe(false);
    const parts = Object.fromEntries(res.body.parts.map((p: { id: string }) => [p.id, p]));
    expect(parts.income_trust).toMatchObject({ points: 0, measured: false });
    expect(parts.income_trust.tip.kn.length).toBeGreaterThan(5);
    expect(parts.existing_loan_burden.reason.en).toContain('36% a year');
    expect(parts.documents_complete.reason.en).toMatch(/^0 of \d+ needed documents/);
    expect(res.body.band).toBe('needs_work');

    const stranger = await signInWithPhone(app);
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'en' }, stranger.cookie).expect(200);
    await api.get(`/applications/${rows[0].id}/readiness`, stranger.cookie).expect(404);
  });

  it('runs the monthly fairness report on the test data, with small groups hidden', async () => {
    const res = await client(app).get('/reports/fairness?month=2025-05', admin.cookie).expect(200);
    expect(res.body.files).toBeGreaterThan(25);
    expect(res.body.version).toBe('2026-12-v1');
    for (const dim of ['gender', 'area', 'district', 'social_category', 'applicant']) {
      const groups = res.body.dimensions[dim] as { suppressed: boolean; files?: number }[];
      expect(groups.length).toBeGreaterThan(0);
      for (const g of groups) if (!g.suppressed) expect(g.files).toBeGreaterThanOrEqual(10);
    }
    expect(res.body.dimensions.gender.find((g: { group: string }) => g.group === 'transgender')?.suppressed ?? true).toBe(true);
    expect(res.body.proxyCheck.passed).toBe(true);
    expect(Array.isArray(res.body.gaps)).toBe(true);
  });

  it('runs the calibration report once outcomes exist', async () => {
    const res = await client(app).get('/reports/calibration', admin.cookie).expect(200);
    expect(res.body.status).toBe('ready');
    expect(res.body.outcomes).toBeGreaterThanOrEqual(60);
    expect(res.body.bands.map((b: { band: string }) => b.band)).toEqual(['needs_work', 'getting_there', 'ready']);
  });

  it('reports files started and finished, drop-outs, savings, rounds and days, with groups and helpers apart', async () => {
    const res = await client(app).get('/reports/overview?month=2025-03', admin.cookie).expect(200);
    const { all, segments } = res.body;
    expect(all.started).toBeGreaterThan(40);
    expect(all.funnel.map((s: { step: string }) => s.step)).toEqual(['interview', 'results', 'documents', 'review', 'sent', 'decision']);
    expect(all.funnel[0].reached).toBe(all.started);
    expect(all.savings.filesWithSaving).toBeGreaterThan(0);
    expect(all.followingTheMoney.averageRounds).toBeGreaterThan(0);
    expect(segments.group_self.started + segments.group_helper.started).toBeGreaterThan(0);
    expect(segments.person_helper.started).toBeGreaterThan(0);
    expect(segments.person_self.started + segments.person_helper.started + segments.group_self.started + segments.group_helper.started).toBe(all.started);
    await client(app).get('/reports/overview?month=2025-13', admin.cookie).expect(400);
  });

  it('publishes the method, weights and latest results without sign-in', async () => {
    const res = await client(app).get('/score/method').expect(200);
    expect(res.body.method.calibrated).toBe(false);
    expect(res.body.method.inputs).toHaveLength(7);
    expect(res.body.method.inputs.reduce((s: number, i: { weight: number }) => s + i.weight, 0)).toBe(100);
    expect(res.body.method.inputs[0].name.kn.length).toBeGreaterThan(3);
    expect(res.body.fairness).toHaveProperty('gender');
    expect(res.body.fairness).not.toHaveProperty('district');
    expect(res.body.calibration).toHaveProperty('status');
  });

  it('runs the monthly job and notes it in the history log (counts only)', async () => {
    const summary = await app.get(ReportsService).monthly(new Date('2025-06-15T00:00:00Z'));
    expect(summary).toBeNull(); // switched off in tests by FAIRNESS_JOB=off
    process.env.FAIRNESS_JOB = 'on';
    const run = await app.get(ReportsService).monthly(new Date('2025-06-15T00:00:00Z'));
    process.env.FAIRNESS_JOB = 'off';
    expect(run).toMatchObject({ month: '2025-05', proxyCheckPassed: true });
    const { rows } = await pool.query("select details from audit_events where action = 'fairness.report-run' order by id desc limit 1");
    expect(rows[0].details).toMatchObject({ month: '2025-05' });
  });
});
