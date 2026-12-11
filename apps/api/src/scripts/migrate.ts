/**
 * Brings the database up to date on deploy, before the new API starts:
 *
 *   node dist/scripts/migrate.js        (in the container: the image's `migrate` command)
 *
 * Uses drizzle-orm's migrator (no drizzle-kit in production) and the SQL files in ./drizzle. A PostgreSQL advisory lock
 * makes a second copy wait instead of running the same migration twice. Each migration runs in a transaction.
 */
import { resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Set DATABASE_URL.');
  process.exit(1);
}

// dist/scripts → ../../drizzle (the folder copied next to dist in the image).
const migrationsFolder = process.env.MIGRATIONS_DIR ?? resolve(import.meta.dirname, '../../drizzle');
const LOCK = 7_301_208; // any fixed number, the same for every copy of this script

const pool = new Pool({ connectionString: url, max: 1 });
const client = await pool.connect();
try {
  await client.query('select pg_advisory_lock($1)', [LOCK]);
  const started = Date.now();
  await migrate(drizzle({ client }), { migrationsFolder });
  console.log(`Migrations up to date (${Date.now() - started} ms, from ${migrationsFolder}).`);
} catch (e) {
  console.error('Migration failed:', e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await client.query('select pg_advisory_unlock($1)', [LOCK]).catch(() => undefined);
  client.release();
  await pool.end();
}
