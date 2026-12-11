/**
 * Creates a staff account (lender, agency, federation or admin). Staff can't sign themselves up.
 *
 *   pnpm staff:create <email> <role> "<name>"
 *
 * Asks for the password without showing it (or reads STAFF_PASSWORD, for scripts).
 */
import { createInterface } from 'node:readline/promises';
import { PasswordHasher } from '@nestjs/authentication';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { z } from 'zod';
import { auditEvents, users } from '../db/schema.js';
import { STAFF_ROLES } from '../users/user.js';

const args = z
  .tuple([z.email(), z.enum(STAFF_ROLES), z.string().trim().min(1).max(80)])
  .safeParse(process.argv.slice(2));
if (!args.success) {
  console.error(`Usage: pnpm staff:create <email> <${STAFF_ROLES.join('|')}> "<name>"`);
  process.exit(1);
}
const [rawEmail, role, name] = args.data;
const email = rawEmail.trim().normalize('NFC').toLowerCase();

async function askHidden(question: string) {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  // Show the question, then hide what is typed.
  const out = rl as unknown as { _writeToOutput: (s: string) => void };
  process.stdout.write(question);
  out._writeToOutput = () => undefined;
  const answer = await rl.question('');
  rl.close();
  process.stdout.write('\n');
  return answer;
}

let password = process.env.STAFF_PASSWORD;
if (!password) {
  password = await askHidden('Password (12+ characters): ');
  if ((await askHidden('Same password again: ')) !== password) {
    console.error('The passwords are different.');
    process.exit(1);
  }
}
if (password.length < 12) {
  console.error('Use at least 12 characters.');
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
try {
  const db = drizzle({ client: pool });
  const passwordHash = await new PasswordHasher().hash(password);
  const [user] = await db.insert(users).values({ role, email, name, passwordHash }).returning({ id: users.id });
  await db.insert(auditEvents).values({ actorId: null, subjectId: user.id, action: 'account.created', details: { method: 'staff-script', role } });
  console.log(`Created ${role} account ${email}.`);
} catch (error) {
  const code = (error as { code?: string; cause?: { code?: string } }).cause?.code ?? (error as { code?: string }).code;
  console.error(code === '23505' ? `An account with ${email} already exists.` : error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
