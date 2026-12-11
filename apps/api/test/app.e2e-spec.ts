import type { NestExpressApplication } from '@nestjs/platform-express';
import { client, startApp } from './support/app.js';

describe('Health', () => {
  let app: NestExpressApplication;
  beforeAll(async () => (app = await startApp()));
  afterAll(() => app.close());

  it('GET /health reaches the database, with no sign-in', () =>
    client(app).get('/health').expect(200).expect({ ok: true, database: 'up' }));

  it('sends security headers', async () => {
    const res = await client(app).get('/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
  });
});
