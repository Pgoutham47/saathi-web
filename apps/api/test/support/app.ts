import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';

export const WEB = 'http://localhost:3100';

/** A fresh app (fresh rate limits) with the same security settings as the real server. */
export async function startApp(override?: (builder: TestingModuleBuilder) => TestingModuleBuilder) {
  const builder = Test.createTestingModule({ imports: [AppModule] });
  const moduleRef = await (override ? override(builder) : builder).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ logger: ['error'] });
  configureApp(app);
  await app.init();
  return app;
}

/** A random valid Indian mobile number, so test runs never collide. */
export function randomPhone() {
  return `9${Math.floor(100000000 + Math.random() * 899999999)}`;
}

/** The session cookie from a response, ready to send back. */
export function sessionCookie(res: request.Response) {
  const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
  const sid = cookies.find((c) => c.startsWith('__Host-sid='));
  if (!sid) throw new Error('No session cookie in the response');
  return sid.split(';')[0];
}

/** Requests the way the web app sends them: same origin. */
export function client(app: NestExpressApplication) {
  const server = app.getHttpServer() as App;
  return {
    get: (path: string, cookie?: string) => withHeaders(request(server).get(path), cookie),
    post: (path: string, body?: object, cookie?: string) => withHeaders(request(server).post(path), cookie).send(body),
    patch: (path: string, body?: object, cookie?: string) => withHeaders(request(server).patch(path), cookie).send(body),
    put: (path: string, body?: object, cookie?: string) => withHeaders(request(server).put(path), cookie).send(body),
    delete: (path: string, cookie?: string) => withHeaders(request(server).delete(path), cookie),
  };
}

function withHeaders(req: request.Test, cookie?: string) {
  req.set('Origin', WEB).set('Sec-Fetch-Site', 'same-origin');
  return cookie ? req.set('Cookie', cookie) : req;
}

/** Signs a phone in with a development code; returns the cookie and the response body. */
export async function signInWithPhone(app: NestExpressApplication, phone = randomPhone(), language?: string) {
  const api = client(app);
  const sent = await api.post('/auth/phone/code', { phone }).expect(202);
  const res = await api.post('/auth/phone/verify', { phone, code: sent.body.devCode, language }).expect(200);
  return { cookie: sessionCookie(res), body: res.body, phone };
}
