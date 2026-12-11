import { and, eq, inArray, isNull } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { federationStaff, groups, helperLinks, helperProfiles } from '../db/schema.js';
import type { User } from '../users/user.js';

/** The federation a federation login works for, if it has been linked to one. */
export async function federationOf(db: Database, userId: string): Promise<string | null> {
  const [row] = await db.select().from(federationStaff).where(eq(federationStaff.userId, userId));
  return row?.federationId ?? null;
}

/**
 * Which applicants (people, or groups' own accounts) this person may see: null means all (admin).
 * A helper: those who said yes to them and have not removed them. A federation: its member groups, and the people its
 * helpers are linked to. A group's leader: their own groups.
 */
export async function visibleApplicantIds(db: Database, user: User): Promise<Set<string> | null> {
  if (user.role === 'admin') return null;
  if (user.role === 'helper') {
    const rows = await db
      .select({ id: helperLinks.applicantId })
      .from(helperLinks)
      .where(and(eq(helperLinks.helperId, user.id), eq(helperLinks.status, 'active')));
    return new Set(rows.map((r) => r.id));
  }
  if (user.role === 'federation') {
    const federationId = await federationOf(db, user.id);
    if (!federationId) return new Set();
    const groupRows = await db
      .select({ id: groups.applicantId })
      .from(groups)
      .where(and(eq(groups.federationId, federationId), isNull(groups.deletedAt)));
    const helpers = await db.select({ id: helperProfiles.userId }).from(helperProfiles).where(eq(helperProfiles.federationId, federationId));
    const linked = helpers.length
      ? await db
          .select({ id: helperLinks.applicantId })
          .from(helperLinks)
          .where(
            and(
              inArray(
                helperLinks.helperId,
                helpers.map((h) => h.id),
              ),
              eq(helperLinks.status, 'active'),
            ),
          )
      : [];
    return new Set([...groupRows, ...linked].map((r) => r.id));
  }
  if (user.role === 'applicant') {
    const rows = await db
      .select({ id: groups.applicantId })
      .from(groups)
      .where(and(eq(groups.leaderId, user.id), isNull(groups.deletedAt)));
    return new Set(rows.map((r) => r.id));
  }
  return new Set();
}
