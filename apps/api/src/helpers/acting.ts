import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { assistedApplications, groups, helperLinks, users } from '../db/schema.js';
import type { ActingAs, User } from '../users/user.js';

/** What the session remembers while a helper or a group leader works for an applicant. */
export interface ActingState {
  for: string;
  as: ActingAs;
}

export const ACTING_KEY = 'acting';

export function actingOf(metadata: Record<string, unknown> | undefined): ActingState | null {
  const value = metadata?.[ACTING_KEY] as Partial<ActingState> | undefined;
  if (!value || typeof value.for !== 'string' || (value.as !== 'helper' && value.as !== 'group_leader')) return null;
  return { for: value.for, as: value.as };
}

/**
 * While acting, which routes see the applicant (subject), which see the helper's own account (own), and which are refused.
 * The applicant's own controls stay with the applicant: deleting their data, their agreement to the notice, their name
 * and language, their history and their helpers. Staff desks are never reachable as an applicant.
 */
export type RouteKind = 'subject' | 'own' | 'blocked';

const OWN = /^\/(auth|helpers|groups|federation|acting|health)(\/|$)|^\/agent\/alerts$/;
const SUBJECT = /^\/applications(\/|$)/;

export function classifyRoute(method: string, path: string): RouteKind {
  if (OWN.test(path)) return 'own';
  if (SUBJECT.test(path)) return 'subject';
  if (path === '/me' && method === 'GET') return 'subject';
  if (path === '/consent/notice') return 'subject';
  return 'blocked';
}

/** Applicant routes a helper can't use even while acting: choices that only the person can make. */
const HELPER_NEVER = /^\/applications\/[^/]+\/repayment-consent\/?$/i;
export const personOnly = (path: string) => HELPER_NEVER.test(path);

const APPLICATION_IN_PATH = /^\/applications\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(\/|$)/i;

/**
 * Lets a helper or a group's leader act for an applicant (a person or a group's own account) within the existing applicant
 * routes. Checked on every request: a removed link or a changed leader stops it at once.
 */
@Injectable()
export class ActingResolver {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** May `actor` act for `subjectId` as `as`? */
  async allowed(actor: User, subjectId: string, as: ActingAs): Promise<boolean> {
    if (as === 'helper') {
      if (actor.role !== 'helper') return false;
      const [link] = await this.db
        .select({ id: helperLinks.id })
        .from(helperLinks)
        .where(and(eq(helperLinks.helperId, actor.id), eq(helperLinks.applicantId, subjectId), eq(helperLinks.status, 'active')));
      return !!link;
    }
    const [group] = await this.db
      .select({ id: groups.id })
      .from(groups)
      .where(and(eq(groups.applicantId, subjectId), eq(groups.leaderId, actor.id), isNull(groups.deletedAt)));
    return !!group;
  }

  /**
   * The user the request runs as. Without acting state: the signed-in user. While acting: the applicant on applicant routes,
   * the helper on their own routes, and a refusal elsewhere.
   */
  async resolve(user: User, metadata: Record<string, unknown> | undefined, request: { method?: string; originalUrl?: string; url?: string }): Promise<User> {
    const acting = actingOf(metadata);
    if (!acting) return user;
    const method = (request.method ?? 'GET').toUpperCase();
    const path = (request.originalUrl ?? request.url ?? '/').split('?')[0];
    const kind = classifyRoute(method, path);
    if (kind === 'own') return user;
    if (!(await this.allowed(user, acting.for, acting.as))) throw new ForbiddenException('acting-ended');
    if (kind === 'blocked') throw new ForbiddenException('stop-helping-first');
    // The yes to the lender recording repayments is the person's own choice: a helper can't give or take it back.
    if (acting.as === 'helper' && personOnly(path)) throw new ForbiddenException('applicant-only');
    const [row] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.id, acting.for), isNull(users.deletedAt)));
    if (!row || row.role !== 'applicant') throw new ForbiddenException('acting-ended');
    const subject: User = {
      id: row.id,
      role: row.role,
      phone: row.phone,
      email: row.email,
      name: row.name,
      language: row.language,
      actingBy: { id: user.id, role: user.role, as: acting.as, name: user.name },
    };
    const application = APPLICATION_IN_PATH.exec(path)?.[1];
    if (application && method !== 'GET') await this.markAssisted(application, subject.id, user.id, acting.as);
    return subject;
  }

  /** Records that this person acted on this application for the applicant (Phase 7 counts these). */
  async markAssisted(applicationId: string, applicantId: string, actorId: string, as: ActingAs) {
    const now = new Date();
    await this.db.execute(sql`
      insert into ${assistedApplications} (application_id, applicant_id, actor_id, actor_kind, first_at, last_at)
      select ${applicationId}, ${applicantId}, ${actorId}, ${as}, ${now}, ${now}
      where exists (select 1 from applications a where a.id = ${applicationId} and a.user_id = ${applicantId})
      on conflict (application_id, actor_id) do update set last_at = excluded.last_at`);
  }
}
