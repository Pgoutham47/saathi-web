/**
 * Loads clearly fake applications (names start with "FAKE-SEED") so the reports, the fairness report and the proxy check
 * have something realistic to run on. Only for test and development databases, and only when asked:
 *
 *   pnpm seed:fake --yes-fake-data [--count 400] [--seed 7] [--months 12] [--until 2026-12-01]
 *   pnpm seed:fake --yes-fake-data --remove        (takes every fake row out again)
 *
 * Refuses when NODE_ENV=production, without --yes-fake-data, or when the database name does not contain "test" or "dev"
 * (list a dev database such as saathi_web in SEED_FAKE_DATABASES to allow it).
 */
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { generateFakeApplicants } from '../reports/seed/fake-data.js';
import { argValue, seedRefusal } from '../reports/seed/guard.js';
import { removeFakeData, writeFakeData } from '../reports/seed/write-fake-data.js';

const args = process.argv.slice(2);
const refusal = seedRefusal(process.env, args);
if (refusal) {
  console.error(`Not loading fake data: ${refusal}`);
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
try {
  const db = drizzle({ client: pool });
  if (args.includes('--remove')) {
    console.log(`Removed fake data: ${JSON.stringify(await removeFakeData(db))}`);
  } else {
    const until = argValue(args, '--until');
    const people = generateFakeApplicants({
      count: Number(argValue(args, '--count') ?? 400),
      seed: Number(argValue(args, '--seed') ?? 7),
      months: Number(argValue(args, '--months') ?? 12),
      until: until ? new Date(`${until}T00:00:00Z`) : new Date(),
    });
    console.log(`Loaded fake data: ${JSON.stringify(await writeFakeData(db, people))}`);
  }
} finally {
  await pool.end();
}
