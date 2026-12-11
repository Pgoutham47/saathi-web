import { randomUUID } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PasswordHasher } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Pool } from 'pg';
import { CURRENT_NOTICE_VERSION } from '../src/consent/notice.js';
import { client, randomPhone, sessionCookie, signInWithPhone, startApp } from './support/app.js';
import { signInAdmin } from './support/staff.js';

const PASSWORD = 'e2e phase 8 test password';

// Phase 8 security review: the fixes, end to end on a real database.
describe('Pilot security fixes', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  const api = () => client(app);
  const suffix = randomUUID().slice(0, 8);

  beforeAll(async () => {
    process.env.AGENT_MODE = 'scripted';
    process.env.DOCUMENT_STORAGE_DIR = mkdtempSync(join(tmpdir(), 'saathi-p8-'));
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    app = await startApp();
  });
  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  async function staff(role: 'lender' | 'federation') {
    const email = `${role}-${randomUUID()}@saathi.test`;
    const hash = await new PasswordHasher().hash(PASSWORD);
    const { rows } = await pool.query('insert into users (role, email, name, password_hash) values ($1, $2, $3, $4) returning id', [role, email, `E2E ${role}`, hash]);
    const res = await api().post('/auth/staff/sign-in', { email, password: PASSWORD }).expect(200);
    return { id: rows[0].id as string, email, cookie: sessionCookie(res) };
  }

  async function applicant(phone?: string) {
    const signedIn = await signInWithPhone(app, phone);
    await api().post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'en' }, signedIn.cookie).expect(200);
    return { cookie: signedIn.cookie, id: signedIn.body.user.id as string, phone: signedIn.phone };
  }

  it('a bank officer cannot start an application (and so cannot file one to their own desk)', async () => {
    const officer = await staff('lender');
    await api().post('/applications', {}, officer.cookie).expect(403);
  });

  it('a federation cannot take another federation’s helper, or turn a person’s account into a helper', async () => {
    const admin = await signInAdmin(app, pool);
    for (const code of [`fed-a-${suffix}`, `fed-b-${suffix}`]) await api().post('/federation/admin/federations', { code, name: code, district: 'kolar' }, admin.cookie).expect(201);
    const a = await staff('federation');
    const b = await staff('federation');
    await api().post('/federation/admin/members', { email: a.email, federationCode: `fed-a-${suffix}` }, admin.cookie).expect(200);
    await api().post('/federation/admin/members', { email: b.email, federationCode: `fed-b-${suffix}` }, admin.cookie).expect(200);

    const helperPhone = randomPhone();
    await api().post('/federation/helpers', { phone: helperPhone, name: 'Manju', kind: 'cyber_cafe' }, a.cookie).expect(200);
    // Again by the same federation: fine (an update).
    await api().post('/federation/helpers', { phone: helperPhone, name: 'Manju', kind: 'crp' }, a.cookie).expect(200);
    expect((await api().post('/federation/helpers', { phone: helperPhone, name: 'Manju', kind: 'cyber_cafe' }, b.cookie).expect(409)).body.message).toBe('helper-registered-elsewhere');
    expect((await api().get('/federation/helpers', a.cookie).expect(200)).body.helpers).toHaveLength(1);
    expect((await api().get('/federation/helpers', b.cookie).expect(200)).body.helpers).toHaveLength(0);

    const person = await applicant();
    expect((await api().post('/federation/helpers', { phone: person.phone, name: 'Someone', kind: 'other' }, a.cookie).expect(409)).body.message).toBe('already-registered');
    expect((await pool.query('select role from users where id = $1', [person.id])).rows[0].role).toBe('applicant');
  });

  it('“delete my data” ends the helper links of the person who deleted', async () => {
    const admin = await signInAdmin(app, pool);
    const helperPhone = randomPhone();
    await api().post('/federation/helpers', { phone: helperPhone, name: 'Asha', kind: 'bank_mitra' }, admin.cookie).expect(200);
    const helper = await applicant(helperPhone);
    const vendorPhone = randomPhone();
    const sent = (await api().post('/helpers/clients', { phone: vendorPhone }, helper.cookie).expect(202)).body;
    const linked = (await api().post('/helpers/clients/verify', { phone: vendorPhone, code: sent.devCode, name: 'Ravi', language: 'en' }, helper.cookie).expect(200)).body;

    const vendor = await signInWithPhone(app, vendorPhone);
    await api().delete('/me', vendor.cookie).expect(200);

    expect((await pool.query('select status from helper_links where id = $1', [linked.linkId])).rows[0].status).toBe('removed');
    await api().post(`/helpers/clients/${linked.linkId}/act`, {}, helper.cookie).expect((res) => expect([403, 404, 409]).toContain(res.status));
  });

  it('a leader closes her group: its account, members and records are erased; nobody else can close it', async () => {
    const leader = await applicant();
    const other = await applicant();
    const created = (
      await api()
        .post(
          '/groups',
          {
            name: `Close Me SHG ${suffix}`,
            kind: 'shg',
            district: 'kolar',
            area: 'rural',
            formedOn: '2025-03',
            womenOnly: true,
            members: [
              { name: 'Kavya', role: 'leader' },
              { name: 'Shanta', role: 'member' },
            ],
            records: { savings: 1000, internalLoans: 0, meetingsPerMonth: 2, meetingsLast6Months: 12, booksUpdated: true, repayingOnTime: true },
          },
          leader.cookie,
        )
        .expect(201)
    ).body;
    const groupId = created.group.id as string;
    const account = created.group.applicantId as string;

    // A member's consent code can't go to the leader's own phone (she would be saying yes for someone else).
    const shanta = created.members.find((m: { name: string }) => m.name === 'Shanta');
    expect((await api().post(`/groups/${groupId}/members/${shanta.id}/consent/code`, { phone: leader.phone }, leader.cookie).expect(400)).body.message).toBe('member-phone-is-yours');

    await api().delete(`/groups/${groupId}`, other.cookie).expect(404);
    expect((await api().delete(`/groups/${groupId}`, leader.cookie).expect(200)).body).toEqual({ closed: true });
    await api().get(`/groups/${groupId}`, leader.cookie).expect(404);

    expect((await pool.query('select deleted_at, name from users where id = $1', [account])).rows[0]).toMatchObject({ deleted_at: expect.any(Date), name: null });
    expect((await pool.query('select count(*)::int as n from group_members where group_id = $1', [groupId])).rows[0].n).toBe(0);
    expect((await pool.query('select count(*)::int as n from group_records where group_id = $1', [groupId])).rows[0].n).toBe(0);
    expect((await pool.query("select count(*)::int as n from audit_events where action = 'group.closed' and subject_id = $1", [account])).rows[0].n).toBe(1);
  });

  it('an Aadhaar number typed into the chat is kept as its last 4 digits only', async () => {
    const person = await applicant();
    const id = (await api().post('/applications', {}, person.cookie).expect(200)).body.application.id as string;
    await api().post(`/applications/${id}/message`, { text: 'My Aadhaar is 2345 6789 0124, please use it' }, person.cookie).expect(200);
    const { rows } = await pool.query("select text from agent_messages where application_id = $1 and role = 'applicant'", [id]);
    expect(rows.map((r) => r.text).join(' ')).not.toMatch(/2345\s?6789/);
    expect(rows.map((r) => r.text).join(' ')).toMatch(/0124/);
  });

  it('the pilot numbers are for admins, filter by district and lender, and download as CSV', async () => {
    const admin = await signInAdmin(app, pool);
    const person = await applicant();
    await api().get('/reports/pilot?district=kolar', person.cookie).expect(403);
    await api().get('/reports/pilot?district=atlantis', admin.cookie).expect(400);
    await api().get(`/reports/pilot?organisation=no-such-${suffix}`, admin.cookie).expect(404);
    const code = `pilot-bank-${suffix}`;
    await api().post('/desk/admin/organisations', { kind: 'lender', code, name: 'Pilot Bank, Kolar', district: 'kolar' }, admin.cookie).expect(201);
    const report = (await api().get(`/reports/pilot?district=kolar&organisation=${code}&month=all`, admin.cookie).expect(200)).body;
    expect(report).toMatchObject({ sent: 0, completed: 0, organisation: { code, name: 'Pilot Bank, Kolar' }, scope: { district: 'kolar', period: 'all' } });
    expect(report.dropOuts.map((d: { step: string }) => d.step)).toEqual(['interview', 'results', 'documents', 'review']);

    const files = await api().get(`/reports/pilot/files.csv?district=kolar&organisation=${code}`, admin.cookie).expect(200);
    expect(files.headers['content-type']).toMatch(/^text\/csv/);
    expect(files.headers['content-disposition']).toBe(`attachment; filename="saathi-pilot-files-kolar-${code}-all.csv"`);
    expect(files.text.split('\r\n')[0]).toMatch(/^file_id,district,/);
    const summary = await api().get(`/reports/pilot/summary.csv?district=kolar&organisation=${code}`, admin.cookie).expect(200);
    expect(summary.text).toContain('lender,"Pilot Bank, Kolar"');
    expect((await pool.query("select count(*)::int as n from audit_events where actor_id = $1 and action = 'report.exported'", [admin.id])).rows[0].n).toBe(2);
  });
});
