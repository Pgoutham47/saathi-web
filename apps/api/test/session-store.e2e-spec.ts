import type { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { DrizzleSessionStore } from '../src/auth/drizzle-session.store.js';
import type { Database } from '../src/db/database.js';

// The package's own checks for a session store, on a real PostgreSQL pool so parallel calls really race.
describe('DrizzleSessionStore contract', () => {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 8 });
  const db = drizzle({ client: pool }) as Database;
  const storage = { registerSource: () => undefined } as unknown as AuthenticationStorage;
  afterAll(() => pool.end());

  const cases = authenticationStoreContract(() => ({ sessions: new DrizzleSessionStore(db, storage) }), {
    contracts: ['sessions'],
    concurrent: true,
  });
  it.each(cases.map((c) => [c.name, c] as const))('%s', (_name, c) => c.run());
});
