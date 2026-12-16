import { existsSync } from 'node:fs';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

/**
 * Points the tests at the test database, brings it up to date, and empties it: every run starts from nothing, so rows
 * left by earlier runs can't change a result (the fairness report reads every sent file there is).
 */
export default async function setup() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const url = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error('Set TEST_DATABASE_URL (or DATABASE_URL) for the end-to-end tests.');
  const pool = new Pool({ connectionString: url });
  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder: './drizzle' });
    await emptyTestDatabase(pool);
  } finally {
    await pool.end();
  }
}

/** Empties every table in the public schema. Refuses unless the database's own name says it is a test database. */
async function emptyTestDatabase(pool: Pool) {
  const { rows } = await pool.query<{ name: string }>('select current_database() as name');
  const name = rows[0].name;
  if (!/test/i.test(name)) throw new Error(`Not emptying "${name}": the end-to-end tests need a database with "test" in its name (TEST_DATABASE_URL).`);
  const tables = await pool.query<{ tablename: string }>("select tablename from pg_tables where schemaname = 'public'");
  if (!tables.rows.length) return;
  await pool.query(`truncate ${tables.rows.map((t) => `public."${t.tablename}"`).join(', ')} restart identity cascade`);
}
