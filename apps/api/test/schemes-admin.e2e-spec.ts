import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { mudra } from '../src/schemes/catalog/mudra.js';
import { client, signInWithPhone, startApp } from './support/app.js';
import { signInAdmin } from './support/staff.js';

// A rule goes live only after a second admin, not its author, has checked it, and only if its tests pass.
describe('Scheme rules: the two-person check', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  beforeAll(async () => {
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    app = await startApp();
  });
  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  it('applicants cannot see the admin screens', async () => {
    const { cookie } = await signInWithPhone(app);
    await client(app).get('/admin/schemes', cookie).expect(403);
  });

  it('write, send, refuse self-approval, approve as a second admin, then replace', async () => {
    const api = client(app);
    const author = await signInAdmin(app, pool);
    const checker = await signInAdmin(app, pool);
    const scheme = { ...structuredClone(mudra), id: `test-${randomUUID().slice(0, 8)}` };

    // Invalid data is refused with the reasons.
    const bad = await api.post('/admin/schemes/versions', { data: { ...scheme, conditions: [{ ...scheme.conditions[0], all: [{ fact: 'age', op: 'in', value: 5 }] }] } }, author.cookie).expect(400);
    expect(bad.body.issues.length).toBeGreaterThan(0);

    // A draft whose own tests fail can be saved but not sent.
    const broken = structuredClone(scheme);
    broken.tests[0] = { ...broken.tests[0], expect: 'not_eligible' };
    const draft = (await api.post('/admin/schemes/versions', { data: broken }, author.cookie).expect(201)).body;
    expect(draft.testFailures.length).toBe(1);
    await api.post(`/admin/schemes/versions/${draft.id}/submit`, {}, author.cookie).expect(400);

    // Only the author can change the draft; fixed, it can be sent.
    await api.put(`/admin/schemes/versions/${draft.id}`, { data: scheme }, checker.cookie).expect(403);
    await api.post(`/admin/schemes/versions/${draft.id}/submit`, {}, checker.cookie).expect(403);
    await api.put(`/admin/schemes/versions/${draft.id}`, { data: scheme }, author.cookie).expect(200);
    await api.post(`/admin/schemes/versions/${draft.id}/submit`, {}, author.cookie).expect(201);

    // The author cannot approve their own work; the checker must confirm they checked the sources.
    await api.post(`/admin/schemes/versions/${draft.id}/approve`, { checkedAgainstSources: true }, author.cookie).expect(403);
    await api.post(`/admin/schemes/versions/${draft.id}/approve`, {}, checker.cookie).expect(400);
    await api.post(`/admin/schemes/versions/${draft.id}/approve`, { checkedAgainstSources: true, note: 'Checked against the FAQ.' }, checker.cookie).expect(201);
    expect((await api.get(`/admin/schemes/versions/${draft.id}`, author.cookie).expect(200)).body).toMatchObject({ status: 'live', reviewedBy: checker.id });

    // The database itself refuses a self-check.
    await expect(pool.query('update scheme_versions set reviewed_by = created_by where id = $1', [draft.id])).rejects.toThrow(/scheme_versions_two_people/);

    // A second version, checked by the other admin, replaces the first.
    const v2 = (await api.post('/admin/schemes/versions', { data: { ...scheme, lastChecked: '2026-12-08' } }, checker.cookie).expect(201)).body;
    expect(v2.version).toBe(2);
    await api.post(`/admin/schemes/versions/${v2.id}/submit`, {}, checker.cookie).expect(201);
    await api.post(`/admin/schemes/versions/${v2.id}/reject`, { note: 'no' }, author.cookie).expect(400);
    await api.post(`/admin/schemes/versions/${v2.id}/approve`, { checkedAgainstSources: true }, author.cookie).expect(201);
    const statuses = await pool.query('select version, status from scheme_versions where scheme_id = $1 order by version', [scheme.id]);
    expect(statuses.rows).toEqual([{ version: 1, status: 'retired' }, { version: 2, status: 'live' }]);

    // Cleanup, so the test scheme doesn't show to applicants in later runs.
    await pool.query("update scheme_versions set status = 'retired' where scheme_id = $1", [scheme.id]);
  });
});
