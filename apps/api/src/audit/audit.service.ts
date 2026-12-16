import { Injectable, Optional } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { desc, eq } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { auditEvents } from '../db/schema.js';
import type { User } from '../users/user.js';

/** Everything the history log records. Add an action here before using it. */
export type AuditAction =
  | 'account.created'
  | 'signed-in'
  | 'signed-out'
  | 'language.changed'
  | 'consent.given'
  | 'consent.withdrawn'
  | 'ai.allowed'
  | 'ai.stopped'
  | 'data.deleted'
  | 'application.started'
  | 'answers.saved'
  | 'loan.added'
  | 'schemes.checked'
  | 'path.chosen'
  | 'scheme.draft-saved'
  | 'scheme.draft-deleted'
  | 'scheme.submitted'
  | 'scheme.approved'
  | 'scheme.rejected'
  | 'income.document-added'
  | 'income.document-removed'
  | 'income.checked'
  | 'income.unsupported'
  | 'document.checked'
  | 'document.removed'
  | 'udyam.saved'
  | 'file.approved'
  | 'file.sent'
  | 'file.send-code-sent'
  // Phase 4: the lender's and agency's desk (the subject is the applicant, so these show in their history)
  | 'desk.document-viewed'
  | 'desk.phone-viewed'
  | 'desk.request-asked'
  | 'desk.decision-recorded'
  | 'offer.published'
  | 'offer.accepted'
  | 'offer.declined'
  | 'desk.loan-given'
  | 'desk.subsidy-recorded'
  | 'desk.repayment-recorded'
  | 'desk.organisation-added'
  | 'desk.member-added'
  | 'desk.route-saved'
  | 'request.answered'
  | 'repayment.consent-given'
  | 'repayment.consent-withdrawn'
  // Phase 5: the agent working on its own (no actor: the subject is the applicant)
  | 'agent.reminded'
  | 'agent.followed-up'
  | 'agent.notified'
  | 'agent.alerted'
  | 'agent.refused'
  | 'team.ran'
  | 'team.failed'
  | 'team.answered'
  // Phase 6: groups, helpers and federations
  | 'helper.link-requested'
  | 'helper.linked'
  | 'helper.removed'
  | 'acting.started'
  | 'acting.stopped'
  | 'group.created'
  | 'group.updated'
  | 'group.closed'
  | 'group.member-consented'
  | 'federation.added'
  | 'federation.member-added'
  | 'federation.helper-added'
  // A helper asked an owner for money: the owner's report (subject: the owner), an admin checking it, and pausing the helper (subject: the helper)
  | 'helper.reported'
  | 'helper.report-checked'
  | 'helper.paused'
  | 'helper.resumed'
  // Phase 7: reports (admin views, counts only) and the monthly fairness run
  | 'report.viewed'
  | 'report.exported'
  | 'fairness.report-run';

type Details = Record<string, string | number | boolean | null>;

/** The history log. Holds ids and what happened, never personal details. */
@Injectable()
export class AuditService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    @Optional() private readonly auth?: AuthenticationContext<User>,
  ) {}

  async record(action: AuditAction, { actorId, subjectId, details }: { actorId?: string | null; subjectId?: string | null; details?: Details } = {}) {
    // Phase 6: while a helper or a group's leader acts for an applicant, the log names them as the actor and the applicant as the subject.
    const by = this.auth?.user?.actingBy;
    if (by && actorId && actorId === this.auth?.user?.id) {
      subjectId = subjectId ?? actorId;
      actorId = by.id;
      details = { ...details, actedAs: by.as };
    }
    await this.db.insert(auditEvents).values({ action, actorId: actorId ?? null, subjectId: subjectId ?? actorId ?? null, details });
  }

  /** A person's own history, newest first. */
  listFor(userId: string, limit = 50) {
    return this.db
      .select({ id: auditEvents.id, at: auditEvents.at, action: auditEvents.action, details: auditEvents.details })
      .from(auditEvents)
      .where(eq(auditEvents.subjectId, userId))
      .orderBy(desc(auditEvents.at), desc(auditEvents.id))
      .limit(limit);
  }
}
