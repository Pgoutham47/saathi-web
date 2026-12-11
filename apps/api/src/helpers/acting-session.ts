import { ForbiddenException, Injectable } from '@nestjs/common';
import { AuthenticationContext, SignInService } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import type { Database } from '../db/database.js';
import { applications, users } from '../db/schema.js';
import type { ActingAs, User } from '../users/user.js';
import { ACTING_KEY, ActingResolver, actingOf } from './acting.js';

/** Starts and stops "acting for" an applicant on this browser's session (a new session id each time). */
@Injectable()
export class ActingSessions {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly signIn: SignInService,
    private readonly auth: AuthenticationContext,
    private readonly resolver: ActingResolver,
    private readonly audit: AuditService,
  ) {}

  private metadata(): Record<string, unknown> {
    return { ...(this.auth.session as { metadata?: Record<string, unknown> } | null)?.metadata };
  }

  /** The applicant this browser is acting for now, if any. */
  async current(user: User) {
    const acting = actingOf(this.metadata());
    if (!acting || !(await this.resolver.allowed(user, acting.for, acting.as))) return { acting: null };
    const [subject] = await this.db.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, acting.for));
    return { acting: { applicantId: acting.for, as: acting.as, name: subject?.name ?? null } };
  }

  async start(user: User, subjectId: string, as: ActingAs) {
    if (!(await this.resolver.allowed(user, subjectId, as))) throw new ForbiddenException('not-linked');
    const issued = await this.signIn.rotateSession({ metadata: { ...this.metadata(), [ACTING_KEY]: { for: subjectId, as } } });
    if (!issued) throw new ForbiddenException('signed-out');
    await this.audit.record('acting.started', { actorId: user.id, subjectId, details: { as } });
    // The open application, if any, is now worked on by this person.
    const [open] = await this.db
      .select({ id: applications.id })
      .from(applications)
      .where(and(eq(applications.userId, subjectId), isNull(applications.closedAt)))
      .orderBy(desc(applications.createdAt))
      .limit(1);
    if (open) await this.resolver.markAssisted(open.id, subjectId, user.id, as);
    return { acting: { applicantId: subjectId, as } };
  }

  async stop(user: User) {
    const metadata = this.metadata();
    const acting = actingOf(metadata);
    if (!acting) return { acting: null };
    delete metadata[ACTING_KEY];
    await this.signIn.rotateSession({ metadata });
    await this.audit.record('acting.stopped', { actorId: user.id, subjectId: acting.for, details: { as: acting.as } });
    return { acting: null };
  }
}
