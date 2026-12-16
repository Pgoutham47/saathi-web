import type { NestExpressApplication } from '@nestjs/platform-express';
import { Pool } from 'pg';
import { CURRENT_NOTICE_VERSION } from '../src/consent/notice.js';
import { REPORTS_PER_DAY } from '../src/helpers/helper-reports.rules.js';
import { client, randomPhone, sessionCookie, signInWithPhone, startApp } from './support/app.js';
import { signInAdmin } from './support/staff.js';

// Saathi is free for owners and pays the helper. An owner can say a helper asked them for money; an admin checks it and
// can pause the helper. The helper never sees who reported them, and a report alone changes no link or application.
describe('Reporting a helper who asked for money', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  const api = () => client(app);

  let admin: { id: string; cookie: string };
  let helper: { id: string; cookie: string };
  let ownerA: { id: string; cookie: string; phone: string; linkId: string };
  let ownerB: { id: string; cookie: string; phone: string; linkId: string };
  let helperActing: string;
  let reportA: string;
  let reportB: string;

  beforeAll(async () => {
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    app = await startApp();
  });
  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  async function owner() {
    const { cookie, body, phone } = await signInWithPhone(app);
    await api().post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'kn' }, cookie).expect(200);
    return { id: body.user.id as string, cookie, phone };
  }

  /** The helper links an owner with the code sent to the owner's phone. */
  async function link(phone: string) {
    const sent = (await api().post('/helpers/clients', { phone }, helper.cookie).expect(202)).body;
    return (await api().post('/helpers/clients/verify', { phone, code: sent.devCode }, helper.cookie).expect(200)).body.linkId as string;
  }

  const actions = async (subjectId: string) => (await pool.query('select action, actor_id, details from audit_events where subject_id = $1 order by at', [subjectId])).rows;

  it('sets up an admin, a cyber café helper and two owners the helper works for', async () => {
    admin = await signInAdmin(app, pool);
    const helperPhone = randomPhone();
    const { rows } = await pool.query("insert into users (role, phone, name) values ('helper', $1, 'Test Helper Cafe') returning id", [`+91${helperPhone}`]);
    await pool.query("insert into helper_profiles (user_id, kind) values ($1, 'cyber_cafe')", [rows[0].id]);
    const signedIn = await signInWithPhone(app, helperPhone);
    helper = { id: rows[0].id, cookie: signedIn.cookie };
    await api().post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'en' }, helper.cookie).expect(200);

    const a = await owner();
    const b = await owner();
    ownerA = { ...a, linkId: await link(a.phone) };
    ownerB = { ...b, linkId: await link(b.phone) };
    await api().post('/applications', {}, ownerA.cookie).expect(200);
    expect((await api().get('/helpers/clients', helper.cookie).expect(200)).body.clients).toHaveLength(2);
  });

  it('the owner picks the helper and reports the amount and a note', async () => {
    const options = (await api().get('/helpers/reports/options', ownerA.cookie).expect(200)).body.helpers;
    expect(options).toEqual([{ linkId: ownerA.linkId, name: 'Test Helper Cafe', kind: 'cyber_cafe' }]);
    expect((await api().post('/helpers/reports', { linkId: ownerA.linkId, amount: 500, note: 'Asked ₹500 to send my file' }, ownerA.cookie).expect(201)).body).toEqual({ reported: true });
    const [row] = (await pool.query('select id, helper_id, amount, note, status from helper_reports where reporter_id = $1', [ownerA.id])).rows;
    expect(row).toMatchObject({ helper_id: helper.id, amount: 500, note: 'Asked ₹500 to send my file', status: 'open' });
    reportA = row.id;
    // In the owner's own history.
    expect((await actions(ownerA.id)).find((e) => e.action === 'helper.reported')).toMatchObject({ actor_id: ownerA.id, details: { reportId: reportA, named: true } });
  });

  it('"someone else" needs no helper; an owner cannot name a helper linked only to someone else', async () => {
    await api().post('/helpers/reports', { linkId: ownerA.linkId }, ownerB.cookie).expect(404);
    await api().post('/helpers/reports', {}, ownerB.cookie).expect(201);
    reportB = (await pool.query('select id, helper_id from helper_reports where reporter_id = $1', [ownerB.id])).rows[0].id;
    await api().post('/helpers/reports', { amount: -5 }, ownerB.cookie).expect(400);
  });

  it('a report alone changes nothing for the owner or the links', async () => {
    expect((await api().get('/helpers/mine', ownerA.cookie).expect(200)).body.helpers).toMatchObject([{ linkId: ownerA.linkId, status: 'active' }]);
    expect((await api().get('/helpers/clients', helper.cookie).expect(200)).body.clients).toHaveLength(2);
    await api().get('/applications/current', ownerA.cookie).expect(200);
  });

  it('the helper never sees reports or who reported them, and cannot report as the owner', async () => {
    await api().get('/helpers/reports', helper.cookie).expect(403);
    await api().get('/helpers/reports/options', helper.cookie).expect(403);
    await api().post('/helpers/reports', {}, helper.cookie).expect(403);
    // Acting for the owner, the helper is still themselves on these routes.
    helperActing = sessionCookie(await api().post(`/helpers/clients/${ownerA.linkId}/act`, {}, helper.cookie).expect(200));
    // Acting gives the browser a new session: the helper's own pages work on it too.
    helper.cookie = helperActing;
    await api().post('/helpers/reports', {}, helperActing).expect(403);
    await api().get('/helpers/reports/options', helperActing).expect(403);
    const own = await actions(helper.id);
    expect(own.some((e) => e.action === 'helper.reported')).toBe(false);
    expect(JSON.stringify(own)).not.toContain(ownerA.id);
  });

  it('only an admin sees the list: open reports first, with the helper and the owner', async () => {
    await api().get('/helpers/reports', ownerA.cookie).expect(403);
    const reports = (await api().get('/helpers/reports', admin.cookie).expect(200)).body.reports;
    const a = reports.find((r: { id: string }) => r.id === reportA);
    const b = reports.find((r: { id: string }) => r.id === reportB);
    expect(a).toMatchObject({ status: 'open', amount: 500, reporterPhone: `+91${ownerA.phone}`, helper: { id: helper.id, name: 'Test Helper Cafe', kind: 'cyber_cafe', liveLinks: 2, pausedLinks: 0 } });
    expect(b).toMatchObject({ status: 'open', amount: null, helper: null });
  });

  it('an admin marks a report checked', async () => {
    await api().post(`/helpers/reports/${reportA}/check`, {}, ownerA.cookie).expect(403);
    const reports = (await api().post(`/helpers/reports/${reportA}/check`, {}, admin.cookie).expect(200)).body.reports;
    expect(reports.find((r: { id: string }) => r.id === reportA)).toMatchObject({ status: 'checked' });
    expect((await actions(ownerA.id)).find((e) => e.action === 'helper.report-checked')).toMatchObject({ actor_id: admin.id, details: { reportId: reportA } });
  });

  it('an admin pauses the helper: they stop acting for anyone and asking anyone new; owners keep their applications', async () => {
    await api().post(`/helpers/reports/${reportB}/pause`, {}, admin.cookie).expect(400);
    await api().post(`/helpers/reports/${reportA}/pause`, {}, helper.cookie).expect(403);
    const reports = (await api().post(`/helpers/reports/${reportA}/pause`, {}, admin.cookie).expect(200)).body.reports;
    expect(reports.find((r: { id: string }) => r.id === reportA).helper).toMatchObject({ liveLinks: 0, pausedLinks: 2 });

    expect((await api().get('/applications/current', helperActing).expect(403)).body.message).toBe('acting-ended');
    expect((await api().get('/helpers/clients', helper.cookie).expect(200)).body.clients).toEqual([]);
    await api().post(`/helpers/clients/${ownerA.linkId}/act`, {}, helper.cookie).expect(404);
    expect((await api().post('/helpers/clients', { phone: randomPhone() }, helper.cookie).expect(403)).body.message).toBe('helper-paused');

    // The owner still sees the helper (paused) and their own application.
    expect((await api().get('/helpers/mine', ownerA.cookie).expect(200)).body.helpers).toMatchObject([{ linkId: ownerA.linkId, status: 'paused' }]);
    await api().get('/applications/current', ownerA.cookie).expect(200);

    // The helper's history says they were paused, never by whom or after which report.
    const paused = (await actions(helper.id)).find((e) => e.action === 'helper.paused');
    expect(paused).toMatchObject({ actor_id: admin.id, details: { links: 2 } });
    expect(JSON.stringify(paused)).not.toContain(reportA);
  });

  it('an owner can still remove a paused helper', async () => {
    expect((await api().delete(`/helpers/mine/${ownerB.linkId}`, ownerB.cookie).expect(200)).body.helpers).toEqual([]);
  });

  it('an admin resumes the helper: each paused link comes back as it was', async () => {
    const reports = (await api().post(`/helpers/reports/${reportA}/resume`, {}, admin.cookie).expect(200)).body.reports;
    expect(reports.find((r: { id: string }) => r.id === reportA).helper).toMatchObject({ liveLinks: 1, pausedLinks: 0 });
    expect((await api().get('/helpers/clients', helper.cookie).expect(200)).body.clients).toMatchObject([{ linkId: ownerA.linkId }]);
    expect((await actions(helper.id)).some((e) => e.action === 'helper.resumed')).toBe(true);
  });

  it(`limits one owner to ${REPORTS_PER_DAY} reports a day`, async () => {
    for (let i = 1; i < REPORTS_PER_DAY; i++) await pool.query('insert into helper_reports (reporter_id) values ($1)', [ownerB.id]);
    await api().post('/helpers/reports', {}, ownerB.cookie).expect(429);
    // Another owner is not held back by it.
    await api().post('/helpers/reports', {}, ownerA.cookie).expect(201);
  });
});
