import type { NestExpressApplication } from '@nestjs/platform-express';
import { Pool } from 'pg';
import { CURRENT_NOTICE_VERSION } from '../src/consent/notice.js';
import { client, signInWithPhone, startApp } from './support/app.js';

// The phase 0 "done when": sign in, read the notice in your language, agree, see home, delete your data,
// with every step in the history log.
describe('Notice, consent and delete my data', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  beforeAll(async () => {
    app = await startApp();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
  });
  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  it('serves the notice in each language, with no sign-in', async () => {
    const api = client(app);
    for (const language of ['en', 'kn', 'hi']) {
      const { body } = await api.get(`/consent/notice?language=${language}`).expect(200);
      expect(body).toMatchObject({ version: CURRENT_NOTICE_VERSION, language });
      expect(body.items.length).toBeGreaterThan(0);
    }
    const kn = await api.get('/consent/notice?language=kn');
    const en = await api.get('/consent/notice?language=en');
    expect(kn.body.title).not.toBe(en.body.title);
    await api.get('/consent/notice?language=fr').expect(400);
  });

  it('runs the whole journey and records each step', async () => {
    const api = client(app);
    const { cookie, phone, body: signedIn } = await signInWithPhone(app, undefined, 'kn');
    const userId = signedIn.user.id;

    // Agreeing to an old notice is refused; the current one is recorded once.
    await api.post('/consent', { noticeVersion: '2000-01-v0', language: 'kn' }, cookie).expect(409);
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'kn' }, cookie).expect(200);
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'kn' }, cookie).expect(200);
    const me = await api.get('/me', cookie).expect(200);
    expect(me.body.consent).toMatchObject({ given: true, required: CURRENT_NOTICE_VERSION });

    await api.patch('/me', { language: 'hi' }, cookie).expect(200);

    // Withdrawing consent; the person can agree again.
    await api.post('/consent/withdraw', {}, cookie).expect(200);
    expect((await api.get('/me', cookie)).body.consent.given).toBe(false);
    await api.post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language: 'hi' }, cookie).expect(200);

    const history = await api.get('/me/history', cookie).expect(200);
    const actions = history.body.events.map((e: { action: string }) => e.action).reverse();
    expect(actions).toEqual([
      'account.created',
      'signed-in',
      'consent.given',
      'language.changed',
      'consent.withdrawn',
      'consent.given',
    ]);

    // Delete my data.
    await api.delete('/me', cookie).expect(200).expect({ deleted: true });
    await api.get('/me', cookie).expect(401);

    const { rows } = await pool.query('select phone, email, name, deleted_at from users where id = $1', [userId]);
    expect(rows[0]).toMatchObject({ phone: null, email: null, name: null });
    expect(rows[0].deleted_at).not.toBeNull();
    const consents = await pool.query('select withdrawn_at from consents where user_id = $1', [userId]);
    expect(consents.rows.every((c) => c.withdrawn_at !== null)).toBe(true);
    const audit = await pool.query('select action, details from audit_events where subject_id = $1 order by id', [userId]);
    expect(audit.rows.at(-1).action).toBe('data.deleted');
    expect(JSON.stringify(audit.rows)).not.toContain(phone.slice(-6));
    const sessions = await pool.query('select count(*)::int as n from sessions where user_id = $1', [userId]);
    expect(sessions.rows[0].n).toBe(0);

    // The same phone can start again, as a new person.
    const again = await signInWithPhone(app, phone);
    expect(again.body.isNew).toBe(true);
    expect(again.body.user.id).not.toBe(userId);
  });
});
