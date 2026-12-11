/**
 * Loads the researched schemes (src/schemes/catalog) as versions waiting for a second admin to check them.
 * Nothing goes live from here: another admin must open each one, compare it with its sources and approve it.
 *
 *   pnpm schemes:seed <author-admin-email>
 *
 * A scheme that already has a version waiting, or a live version with the same rules, is skipped.
 */
import { drizzle } from 'drizzle-orm/node-postgres';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { Pool } from 'pg';
import { z } from 'zod';
import { auditEvents, schemeVersions, users } from '../db/schema.js';
import { CATALOG } from '../schemes/catalog/index.js';
import { runSchemeTests } from '../schemes/engine.js';
import { schemeDataSchema } from '../schemes/scheme.schema.js';

const email = z.email().safeParse(process.argv[2]?.trim().toLowerCase());
if (!email.success) {
  console.error('Usage: pnpm schemes:seed <author-admin-email>');
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
try {
  const db = drizzle({ client: pool });
  const [author] = await db.select({ id: users.id, role: users.role }).from(users).where(eq(users.email, email.data));
  if (author?.role !== 'admin') throw new Error(`${email.data} is not an admin account.`);

  for (const scheme of CATALOG) {
    const data = schemeDataSchema.parse(scheme);
    const failures = runSchemeTests(data);
    if (failures.length) throw new Error(`${data.id}: its tests fail:\n${failures.join('\n')}`);

    const existing = await db
      .select({ status: schemeVersions.status, data: schemeVersions.data })
      .from(schemeVersions)
      .where(and(eq(schemeVersions.schemeId, data.id), inArray(schemeVersions.status, ['draft', 'in_review', 'live'])));
    if (existing.some((v) => v.status !== 'live' || JSON.stringify(v.data) === JSON.stringify(data))) {
      console.log(`${data.id}: skipped (already waiting or live)`);
      continue;
    }
    await db.transaction(async (tx) => {
      const [{ next }] = await tx
        .select({ next: sql<number>`coalesce(max(${schemeVersions.version}), 0) + 1` })
        .from(schemeVersions)
        .where(eq(schemeVersions.schemeId, data.id));
      const [row] = await tx
        .insert(schemeVersions)
        .values({ schemeId: data.id, version: Number(next), data, status: 'in_review', createdBy: author.id, submittedAt: new Date() })
        .returning({ id: schemeVersions.id });
      await tx.insert(auditEvents).values({
        actorId: author.id,
        subjectId: author.id,
        action: 'scheme.submitted',
        details: { schemeId: data.id, versionId: row.id, version: Number(next), by: 'seed-script' },
      });
    });
    console.log(`${data.id}: waiting for a second admin to check it`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
