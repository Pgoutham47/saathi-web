import { randomUUID } from 'node:crypto';
import { PasswordHasher } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Pool } from 'pg';
import { CATALOG } from '../../src/schemes/catalog/index.js';
import { client, sessionCookie } from './app.js';

const PASSWORD = 'e2e admin test password';

/** A new admin account, signed in. */
export async function signInAdmin(app: NestExpressApplication, pool: Pool) {
  const email = `admin-${randomUUID()}@saathi.test`;
  const hash = await new PasswordHasher().hash(PASSWORD);
  const { rows } = await pool.query("insert into users (role, email, name, password_hash) values ('admin', $1, 'E2E Admin', $2) returning id", [email, hash]);
  const res = await client(app).post('/auth/staff/sign-in', { email, password: PASSWORD }).expect(200);
  return { id: rows[0].id as string, cookie: sessionCookie(res) };
}

/**
 * Makes the researched catalog live in the test database, as two admins would (written by one, checked by another).
 * Test setup only: the real path is the seed script plus the admin check screen.
 */
export async function ensureCatalogLive(pool: Pool) {
  const hash = await new PasswordHasher().hash(PASSWORD);
  const author = await pool.query("insert into users (role, email, name, password_hash) values ('admin', $1, 'Author', $2) returning id", [`author-${randomUUID()}@saathi.test`, hash]);
  const checker = await pool.query("insert into users (role, email, name, password_hash) values ('admin', $1, 'Checker', $2) returning id", [`checker-${randomUUID()}@saathi.test`, hash]);
  for (const scheme of CATALOG) {
    const live = await pool.query("select data from scheme_versions where scheme_id = $1 and status = 'live'", [scheme.id]);
    if (live.rows[0] && JSON.stringify(live.rows[0].data) === JSON.stringify(scheme)) continue;
    await pool.query("update scheme_versions set status = 'retired' where scheme_id = $1 and status = 'live'", [scheme.id]);
    await pool.query(
      `insert into scheme_versions (scheme_id, version, data, status, created_by, submitted_at, reviewed_by, reviewed_at)
       values ($1, (select coalesce(max(version), 0) + 1 from scheme_versions where scheme_id = $1), $2, 'live', $3, now(), $4, now())`,
      [scheme.id, JSON.stringify(scheme), author.rows[0].id, checker.rows[0].id],
    );
  }
}
