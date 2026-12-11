import { PasswordHasher } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { UsersRepository } from '../src/users/users.repository.js';
import { client, randomPhone, sessionCookie, signInWithPhone, startApp, WEB } from './support/app.js';

describe('Signing in', () => {
  let app: NestExpressApplication;
  beforeAll(async () => (app = await startApp()));
  afterAll(() => app.close());

  it('signs an applicant in with a phone code and creates the account once', async () => {
    const phone = randomPhone();
    const first = await signInWithPhone(app, `+91 ${phone}`, 'kn');
    expect(first.body).toMatchObject({ isNew: true, user: { role: 'applicant', language: 'kn' } });
    expect(first.body.user.phone).toBe(`••••••${phone.slice(-4)}`);

    const me = await client(app).get('/me', first.cookie).expect(200);
    expect(me.body.user.id).toBe(first.body.user.id);
    expect(me.body.consent.given).toBe(false);

    const again = await signInWithPhone(app, `0${phone}`);
    expect(again.body).toMatchObject({ isNew: false, user: { id: first.body.user.id } });
  });

  it('refuses an invalid phone number', () =>
    client(app).post('/auth/phone/code', { phone: '12345' }).expect(400));

  it('refuses a wrong code, and locks the code after 5 wrong tries', async () => {
    const api = client(app);
    const phone = randomPhone();
    const { body } = await api.post('/auth/phone/code', { phone }).expect(202);
    const wrong = body.devCode === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) await api.post('/auth/phone/verify', { phone, code: wrong }).expect(401);
    await api.post('/auth/phone/verify', { phone, code: body.devCode }).expect(401);
  });

  it('uses a code only once', async () => {
    const api = client(app);
    const phone = randomPhone();
    const { body } = await api.post('/auth/phone/code', { phone }).expect(202);
    await api.post('/auth/phone/verify', { phone, code: body.devCode }).expect(200);
    await api.post('/auth/phone/verify', { phone, code: body.devCode }).expect(401);
  });

  it('needs a session for anything private', () => client(app).get('/me').expect(401));

  it('signs out', async () => {
    const { cookie } = await signInWithPhone(app);
    await client(app).post('/auth/sign-out', {}, cookie).expect(204);
    await client(app).get('/me', cookie).expect(401);
  });

  it('signs staff in with email and password, and only staff', async () => {
    const email = `officer-${Date.now()}@bank.test`;
    const hash = await app.get(PasswordHasher).hash('a long test password');
    await app.get(UsersRepository).createStaff(email, 'lender', 'Test Officer', hash);
    const api = client(app);

    await api.post('/auth/staff/sign-in', { email, password: 'wrong password' }).expect(401);
    await api.post('/auth/staff/sign-in', { email: 'nobody@bank.test', password: 'a long test password' }).expect(401);
    const res = await api.post('/auth/staff/sign-in', { email: email.toUpperCase(), password: 'a long test password' }).expect(200);
    expect(res.body.user).toMatchObject({ role: 'lender', email });
    const me = await api.get('/me', sessionCookie(res)).expect(200);
    expect(me.body.user.role).toBe('lender');
  });

  it('rejects a state-changing request from another site', () =>
    request(app.getHttpServer() as App)
      .post('/auth/phone/code')
      .set('Origin', 'https://evil.example')
      .set('Sec-Fetch-Site', 'cross-site')
      .send({ phone: randomPhone() })
      .expect(403));

  it('accepts the web app as a trusted origin', () =>
    request(app.getHttpServer() as App)
      .post('/auth/phone/code')
      .set('Origin', WEB)
      .set('Sec-Fetch-Site', 'cross-site')
      .send({ phone: randomPhone() })
      .expect(202));
});

describe('Rate limits', () => {
  let app: NestExpressApplication;
  beforeEach(async () => (app = await startApp()));
  afterEach(() => app.close());

  it('sends at most 3 codes to one phone in 15 minutes', async () => {
    const api = client(app);
    const phone = randomPhone();
    for (let i = 0; i < 3; i++) await api.post('/auth/phone/code', { phone }).expect(202);
    await api.post('/auth/phone/code', { phone: `+91${phone}` }).expect(429);
  });

  it('sends at most 10 codes from one address in 15 minutes', async () => {
    const api = client(app);
    for (let i = 0; i < 10; i++) await api.post('/auth/phone/code', { phone: randomPhone() }).expect(202);
    await api.post('/auth/phone/code', { phone: randomPhone() }).expect(429);
  });
});
