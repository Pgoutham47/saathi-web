import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import type { Database } from '../db/database.js';
import { applicationApprovals, bankOffers, documents, fileRequests, lendingFiles, organisations } from '../db/schema.js';
import { ApplicationAccess } from '../documents/applicant.js';
import { KIND_LABELS } from '../documents/kinds.js';
import type { User } from '../users/user.js';
import { FileStatusService } from './file-status.service.js';
import { statusAfterReply } from './moves.js';

/** The applicant's side of a sent file: each step, what the lender or agency asked, replies, and repayment consent. */
@Injectable()
export class ApplicantStatusService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly access: ApplicationAccess,
    private readonly status: FileStatusService,
    private readonly audit: AuditService,
  ) {}

  async view(applicationId: string, user: User) {
    const application = await this.access.mine(applicationId, user);
    const [sent] = await this.db
      .select({ approvedAt: applicationApprovals.approvedAt, sentAt: applicationApprovals.sentAt })
      .from(applicationApprovals)
      .where(and(eq(applicationApprovals.applicationId, application.id), isNotNull(applicationApprovals.sentAt)));
    const [row] = await this.db
      .select({ file: lendingFiles, org: organisations })
      .from(lendingFiles)
      .leftJoin(organisations, eq(organisations.id, lendingFiles.organisationId))
      .where(eq(lendingFiles.applicationId, application.id));
    if (!sent || !row) return { applicationId: application.id, sent: false as const };

    const { file, org } = row;
    const [requests, timeline] = await Promise.all([
      this.db.select().from(fileRequests).where(eq(fileRequests.fileId, file.id)).orderBy(asc(fileRequests.round), asc(fileRequests.askedAt)),
      this.status.timelineFor(application.id),
    ]);
    const byId = new Map(requests.map((r) => [r.id, r]));
    const requestView = (r: (typeof requests)[number]) => ({
      id: r.id,
      round: r.round,
      kind: r.kind,
      documentKind: r.documentKind,
      document: r.documentKind ? KIND_LABELS[r.documentKind] : null,
      note: r.note,
      status: r.status,
      askedAt: r.askedAt,
      answeredAt: r.answeredAt,
      replyText: r.replyText,
      repliedWithDocument: !!r.replyDocumentId,
    });

    return {
      applicationId: application.id,
      sent: true as const,
      status: file.status,
      desk: file.desk,
      organisation: org ? { name: org.name } : null,
      approvedAt: sent.approvedAt,
      sentAt: sent.sentAt,
      // Steps the applicant sees: approval, sending, then each step at the lender or agency (officer "opened" is internal).
      steps: [
        { id: 'approved', type: 'file.approved', at: sent.approvedAt, details: null, request: null },
        ...timeline
          .filter((s) => s.type !== 'file.opened')
          .map((s) => ({ id: String(s.id), type: s.type, at: s.at, details: s.details, request: s.requestId && byId.get(s.requestId) ? requestView(byId.get(s.requestId)!) : null })),
      ],
      openRequests: requests.filter((r) => r.status === 'open').map(requestView),
      decision: {
        rejectionReason: file.rejectionReason,
        rejectionNote: file.rejectionNote,
        loanAmount: file.loanAmount,
        loanGivenOn: file.loanGivenOn,
        subsidyAmount: file.subsidyAmount,
        subsidyReleasedOn: file.subsidyReleasedOn,
      },
      offer: await this.status.latestOffer(file.id),
      mayRespond: user.actingBy?.as !== 'helper',
      repaymentConsent: { given: !!file.repaymentConsentAt, at: file.repaymentConsentAt },
    };
  }

  async respondToOffer(applicationId: string, user: User, offerId: number, accept: boolean) {
    const application = await this.access.mine(applicationId, user);
    if (user.actingBy?.as === 'helper') throw new ForbiddenException('applicant-only');
    const [file] = await this.db.select().from(lendingFiles).where(eq(lendingFiles.applicationId, application.id));
    if (!file || file.desk !== 'lender') throw new NotFoundException('No bank offer.');
    const events = await this.db.transaction(async (tx) => {
      const updatedAt = new Date();
      const [moved] = await tx.update(lendingFiles).set({ status: accept ? 'offer_accepted' : 'offer_declined', updatedAt })
        .where(and(eq(lendingFiles.id, file.id), eq(lendingFiles.status, 'offer_pending'))).returning({ id: lendingFiles.id });
      if (!moved) throw new ConflictException('offer-no-longer-pending');
      const [offer] = await tx.update(bankOffers).set({ accepted: accept, respondedAt: updatedAt })
        .where(and(eq(bankOffers.fileId, file.id), eq(bankOffers.id, offerId), isNull(bankOffers.accepted))).returning({ id: bankOffers.id });
      if (!offer) throw new ConflictException('offer-has-changed');
      return this.status.write(tx, [{ fileId: file.id, applicationId, type: accept ? 'offer.accepted' : 'offer.declined',
        actorId: user.actingBy?.id ?? user.id, actorRole: 'applicant', details: { offerId } }]);
    });
    await this.audit.record(accept ? 'offer.accepted' : 'offer.declined', { actorId: user.actingBy?.id ?? user.id, subjectId: file.applicantId, details: { offerId } });
    await this.status.publish(events);
    return this.view(applicationId, user);
  }

  /** The applicant's answer to one request: words, or a document uploaded first through the documents step. */
  async reply(applicationId: string, requestId: string, user: User, reply: { text?: string; documentId?: string }) {
    const application = await this.access.mine(applicationId, user);
    const [row] = await this.db
      .select({ request: fileRequests, file: lendingFiles })
      .from(fileRequests)
      .innerJoin(lendingFiles, eq(lendingFiles.id, fileRequests.fileId))
      .where(and(eq(fileRequests.id, requestId), eq(lendingFiles.applicationId, application.id)));
    if (!row) throw new NotFoundException('No such request.');
    const { request, file } = row;
    if (request.status !== 'open') throw new ConflictException('already-answered');
    if (file.status !== 'waiting_on_applicant') throw new ConflictException('not-waiting');
    const text = reply.text?.trim() || null;
    if (!text && !reply.documentId) throw new BadRequestException('reply-empty');
    if (request.kind === 'document' && !reply.documentId) throw new BadRequestException('document-required');
    if (reply.documentId) {
      const [doc] = await this.db
        .select()
        .from(documents)
        .where(and(eq(documents.id, reply.documentId), eq(documents.applicationId, application.id), eq(documents.status, 'accepted')));
      if (!doc) throw new BadRequestException('document-not-accepted');
      if (request.documentKind && request.documentKind !== 'other' && doc.kind !== request.documentKind) throw new BadRequestException('wrong-document-kind');
    }

    const events = await this.db.transaction(async (tx) => {
      const answered = await tx
        .update(fileRequests)
        .set({ status: 'answered', answeredAt: new Date(), replyText: text, replyDocumentId: reply.documentId ?? null })
        .where(and(eq(fileRequests.id, request.id), eq(fileRequests.status, 'open')))
        .returning({ id: fileRequests.id });
      if (!answered.length) throw new ConflictException('already-answered');
      const open = await tx.select({ id: fileRequests.id }).from(fileRequests).where(and(eq(fileRequests.fileId, file.id), eq(fileRequests.status, 'open')));
      // Only while the file still waits on the applicant: a decision made meanwhile must not be undone by a late reply.
      const moved = await tx
        .update(lendingFiles)
        .set({ status: statusAfterReply(open.length), updatedAt: new Date() })
        .where(and(eq(lendingFiles.id, file.id), eq(lendingFiles.status, 'waiting_on_applicant')))
        .returning({ id: lendingFiles.id });
      if (!moved.length) throw new ConflictException('not-waiting');
      return this.status.write(tx, [
        {
          fileId: file.id,
          applicationId: application.id,
          type: 'request.answered',
          actorId: user.id,
          actorRole: 'applicant',
          requestId: request.id,
          details: { round: request.round, kind: request.kind, documentKind: request.documentKind, withDocument: !!reply.documentId },
        },
      ]);
    });
    await this.audit.record('request.answered', { actorId: user.id, details: { applicationId: application.id, withDocument: !!reply.documentId } });
    await this.status.publish(events);
    return this.view(applicationId, user);
  }

  /** Yes or no to the lender recording how repayment goes at 3, 6 and 12 months. Can be changed at any time. */
  async repaymentConsent(applicationId: string, user: User, given: boolean) {
    const application = await this.access.mine(applicationId, user);
    const [file] = await this.db.select().from(lendingFiles).where(eq(lendingFiles.applicationId, application.id));
    if (!file) throw new ConflictException('not-sent');
    if (given === !!file.repaymentConsentAt) return this.view(applicationId, user);
    const events = await this.db.transaction(async (tx) => {
      await tx.update(lendingFiles).set({ repaymentConsentAt: given ? new Date() : null, updatedAt: new Date() }).where(eq(lendingFiles.id, file.id));
      return this.status.write(tx, [
        { fileId: file.id, applicationId: application.id, type: given ? 'repayment.consent-given' : 'repayment.consent-withdrawn', actorId: user.id, actorRole: 'applicant' },
      ]);
    });
    await this.audit.record(given ? 'repayment.consent-given' : 'repayment.consent-withdrawn', { actorId: user.id, details: { applicationId: application.id } });
    await this.status.publish(events);
    return this.view(applicationId, user);
  }
}
