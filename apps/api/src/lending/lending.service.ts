import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, inArray, isNull, max } from 'drizzle-orm';
import type { FileIncomeStory } from '../application-file/income-story.js';
import { AuditService } from '../audit/audit.service.js';
import type { Database } from '../db/database.js';
import {
  applicationApprovals,
  bankOffers,
  documents,
  fileEvents,
  fileRequests,
  lendingFiles,
  organisations,
  repaymentRecords,
  routingRules,
  staffMemberships,
  users,
  type ApplicationChoice,
  type DocumentKind,
  type LendingFileStatus,
  type OrganisationKind,
  type RejectionReasonCode,
} from '../db/schema.js';
import { maskedAadhaar } from '../documents/aadhaar.js';
import { KIND_LABELS } from '../documents/kinds.js';
import { DocumentStorage } from '../documents/storage.js';
import type { Reason } from '../income/analysis/reasons.js';
import { IncomeService } from '../income/income.service.js';
import { InterviewRepository } from '../interview/interview.repository.js';
import { SchemesService } from '../schemes/schemes.service.js';
import type { User } from '../users/user.js';
import { deskFor, pickRoute, routeKeys } from './channels.js';
import { deskFigures, fileFigures } from './figures.js';
import { FileStatusService, type NewFileEvent } from './file-status.service.js';
import { guaranteeFor } from './guarantee.js';
import { slowMonth, type BankTerms } from './bank-offer.js';
import { canDo, waitingOn, type DeskAction } from './moves.js';

type FileRow = typeof lendingFiles.$inferSelect;
type Organisation = typeof organisations.$inferSelect;

export interface AskItem {
  kind: 'document' | 'question';
  documentKind?: DocumentKind;
  note?: string;
}

/** Whose turn it is, for sorting the inbox: the officer's own work first. */
const ORDER: Record<string, number> = { officer: 0, applicant: 1, admin: 2 };

const today = () => new Date().toISOString().slice(0, 10);
const dateOf = (d: Date) => d.toISOString().slice(0, 10);

/** The lender's and agency's side: files arrive here when the applicant sends them, officers ask, decide and record. */
@Injectable()
export class LendingService {
  private readonly logger = new Logger(LendingService.name);

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly status: FileStatusService,
    private readonly interview: InterviewRepository,
    private readonly incomes: IncomeService,
    private readonly schemes: SchemesService,
    private readonly storage: DocumentStorage,
    private readonly audit: AuditService,
  ) {}

  // ---------------------------------------------------------------------------
  // Sending (called by ApplicationFileService.send after the approved file is marked sent)

  /** Routes the sent file to a lender branch or an agency office, by scheme and district. */
  async deliver(input: { applicationId: string; approvalId: string; applicantId: string; choice: ApplicationChoice }) {
    const facts = await this.interview.getFacts(input.applicantId);
    const district = typeof facts.district === 'string' ? facts.district : null;
    const keys = routeKeys(input.choice);
    const rules = await this.db.select().from(routingRules).where(inArray(routingRules.routeKey, keys));
    const rule = pickRoute(rules, keys, district);
    const [org] = rule ? await this.db.select().from(organisations).where(eq(organisations.id, rule.organisationId)) : [];
    const desk: OrganisationKind = org?.kind ?? deskFor(input.choice);

    const events = await this.db.transaction(async (tx) => {
      const [file] = await tx
        .insert(lendingFiles)
        .values({
          applicationId: input.applicationId,
          approvalId: input.approvalId,
          applicantId: input.applicantId,
          organisationId: org?.id ?? null,
          desk,
          path: input.choice.path,
          schemeId: input.choice.path === 'scheme' ? (input.choice.schemeId ?? null) : null,
          district,
          status: org ? 'received' : 'unrouted',
        })
        .returning();
      return this.status.write(tx, [
        org
          ? { fileId: file.id, applicationId: file.applicationId, type: 'file.received', actorRole: 'system', details: { organisationId: org.id, desk } }
          : { fileId: file.id, applicationId: file.applicationId, type: 'file.unrouted', actorRole: 'system', details: { routeKey: keys[0] ?? null, district } },
      ]);
    });
    if (!org) this.logger.warn(`No routing rule for ${keys.join(', ')} in ${district ?? 'no district'}: the file waits for an admin.`);
    await this.status.publish(events);
    return org ? { name: org.name, desk: org.kind } : null;
  }

  // ---------------------------------------------------------------------------
  // The officer's dashboard

  /** Incoming files for the officer's branch or office, the officer's own work first. */
  async inbox(user: User) {
    const org = await this.organisationOf(user);
    const rows = await this.db
      .select({ file: lendingFiles, name: users.name, snapshot: applicationApprovals.snapshot })
      .from(lendingFiles)
      .innerJoin(users, eq(users.id, lendingFiles.applicantId))
      .innerJoin(applicationApprovals, eq(applicationApprovals.id, lendingFiles.approvalId))
      .where(eq(lendingFiles.organisationId, org.id))
      .orderBy(desc(lendingFiles.receivedAt));
    const requests = rows.length
      ? await this.db
          .select({ fileId: fileRequests.fileId, round: fileRequests.round, askedAt: fileRequests.askedAt, answeredAt: fileRequests.answeredAt, status: fileRequests.status })
          .from(fileRequests)
          .where(inArray(fileRequests.fileId, rows.map((r) => r.file.id)))
      : [];
    const names = await this.schemeNames();
    const files = rows.map(({ file, name, snapshot }) => {
      const mine = requests.filter((r) => r.fileId === file.id);
      return {
        id: file.id,
        applicantName: name,
        path: file.path,
        schemeId: file.schemeId,
        schemeName: file.schemeId ? (names.get(file.schemeId) ?? file.schemeId) : null,
        amount: loanAmountOf(snapshot),
        district: file.district,
        status: file.status,
        waitingOn: waitingOn(file.status, file.desk),
        openRequests: mine.filter((r) => r.status === 'open').length,
        receivedAt: file.receivedAt,
        figures: fileFigures(file, mine),
      };
    });
    files.sort((a, b) => (ORDER[a.waitingOn ?? ''] ?? 3) - (ORDER[b.waitingOn ?? ''] ?? 3));
    return { organisation: orgView(org), files, totals: deskFigures(files) };
  }

  /** The full file: what the applicant approved, the income summary with its trust level, documents, guarantee, requests and steps. */
  async view(user: User, fileId: string) {
    const { file, org } = await this.fileForOfficer(user, fileId);
    // The first look is a step in the file's history, once. Lock the file so two looks at the same moment (two tabs, a
    // double click) can't both find it unopened and both write the step: the second waits, then sees the first.
    const opened = await this.db.transaction(async (tx) => {
      await tx.select({ id: lendingFiles.id }).from(lendingFiles).where(eq(lendingFiles.id, file.id)).for('update');
      const [seen] = await tx.select({ id: fileEvents.id }).from(fileEvents).where(and(eq(fileEvents.fileId, file.id), eq(fileEvents.type, 'file.opened'))).limit(1);
      return seen ? [] : this.status.write(tx, [{ fileId: file.id, applicationId: file.applicationId, type: 'file.opened', actorId: user.id, actorRole: org.kind }]);
    });
    await this.status.publish(opened);
    const [[approval], [applicant], docs, requests, timeline, repayments, names] = await Promise.all([
      this.db.select().from(applicationApprovals).where(eq(applicationApprovals.id, file.approvalId)),
      this.db.select({ name: users.name, phone: users.phone, language: users.language }).from(users).where(eq(users.id, file.applicantId)),
      this.db.select().from(documents).where(and(eq(documents.applicationId, file.applicationId), eq(documents.status, 'accepted'))).orderBy(asc(documents.createdAt)),
      this.db.select().from(fileRequests).where(eq(fileRequests.fileId, file.id)).orderBy(asc(fileRequests.round), asc(fileRequests.askedAt)),
      this.status.timelineFor(file.applicationId),
      this.db.select().from(repaymentRecords).where(eq(repaymentRecords.fileId, file.id)).orderBy(asc(repaymentRecords.months)),
      this.schemeNames(),
    ]);
    const snapshot = approval.snapshot as { sections?: unknown[]; data?: { udyam?: { status?: string } | null; incomeStory?: FileIncomeStory } };
    return {
      id: file.id,
      organisation: orgView(org),
      // Last 4 digits only; the full number is one click away (GET .../phone), and that click is in the applicant's history.
      applicant: { name: applicant?.name ?? null, phone: applicant?.phone ? `••••••${applicant.phone.slice(-4)}` : null, language: applicant?.language ?? 'en' },
      path: file.path,
      schemeId: file.schemeId,
      schemeName: file.schemeId ? (names.get(file.schemeId) ?? file.schemeId) : null,
      district: file.district,
      status: file.status,
      waitingOn: waitingOn(file.status, file.desk),
      desk: file.desk,
      receivedAt: file.receivedAt,
      decidedAt: file.decidedAt,
      approvedAt: approval.approvedAt,
      sections: snapshot.sections ?? [],
      income: await this.income(file),
      // The income detective's story exactly as the applicant approved it (null for files sent without one).
      incomeStory: snapshot.data?.incomeStory ?? null,
      guarantee: file.desk === 'lender' ? guaranteeFor({ path: file.path, schemeId: file.schemeId ?? undefined }, snapshot.data?.udyam?.status === 'registered') : null,
      documents: docs.map((d) => ({ id: d.id, kind: d.kind, label: KIND_LABELS[d.kind].en, aadhaar: d.aadhaarLast4 ? maskedAadhaar(d.aadhaarLast4) : null, nameCheck: d.nameCheck, mimeType: d.mimeType, addedAt: d.createdAt })),
      requests: requests.map((r) => ({
        id: r.id,
        round: r.round,
        kind: r.kind,
        documentKind: r.documentKind,
        documentLabel: r.documentKind ? KIND_LABELS[r.documentKind].en : null,
        note: r.note,
        status: r.status,
        askedAt: r.askedAt,
        answeredAt: r.answeredAt,
        replyText: r.replyText,
        replyDocumentId: r.replyDocumentId,
      })),
      decision: { rejectionReason: file.rejectionReason, rejectionNote: file.rejectionNote },
      offer: await this.status.latestOffer(file.id),
      loan: file.loanAmount ? { amount: file.loanAmount, on: file.loanGivenOn } : null,
      subsidy: file.subsidyAmount ? { amount: file.subsidyAmount, approvedOn: file.subsidyApprovedOn, releasedOn: file.subsidyReleasedOn } : null,
      repayment: {
        consent: !!file.repaymentConsentAt,
        records: repayments.map((r) => ({ months: r.months, outcome: r.outcome, recordedAt: r.recordedAt })),
        due: dueCheckpoints(file.loanGivenOn, repayments.map((r) => r.months)),
      },
      timeline,
      figures: fileFigures(file, requests),
      can: Object.fromEntries((['ask', 'decide', 'offer', 'loan', 'subsidy_approve', 'subsidy_release', 'repayment'] as DeskAction[]).map((a) => [a, canDo(a, file.status, file.desk)])),
    };
  }

  /** One document's file, for the officer to look at. */
  async documentFile(user: User, fileId: string, documentId: string) {
    const { file } = await this.fileForOfficer(user, fileId);
    const [doc] = await this.db
      .select()
      .from(documents)
      .where(and(eq(documents.id, documentId), eq(documents.applicationId, file.applicationId), eq(documents.status, 'accepted')));
    if (!doc?.storageKey) throw new NotFoundException('No such document.');
    await this.audit.record('desk.document-viewed', { actorId: user.id, subjectId: file.applicantId, details: { fileId: file.id, kind: doc.kind } });
    return { body: await this.storage.get(doc.storageKey), mimeType: doc.mimeType };
  }

  /** The applicant's full phone number, for an officer who needs to call. Recorded in the applicant's history. */
  async applicantPhone(user: User, fileId: string) {
    const { file } = await this.fileForOfficer(user, fileId);
    const [applicant] = await this.db.select({ phone: users.phone }).from(users).where(eq(users.id, file.applicantId));
    await this.audit.record('desk.phone-viewed', { actorId: user.id, subjectId: file.applicantId, details: { fileId: file.id } });
    return { phone: applicant?.phone ?? null };
  }

  /** Asks the applicant for one or more things. Items asked together are one round. */
  async ask(user: User, fileId: string, items: AskItem[]) {
    const { file, org } = await this.fileForOfficer(user, fileId);
    this.check('ask', file);
    for (const item of items) {
      if (item.kind === 'document' && !item.documentKind) throw new BadRequestException('document-kind-required');
      if (item.kind === 'question' && !item.note?.trim()) throw new BadRequestException('question-required');
    }
    const events = await this.db.transaction(async (tx) => {
      // Lock the file so two asks at once get different rounds (and a reply can't slip in between).
      await tx.select({ id: lendingFiles.id }).from(lendingFiles).where(eq(lendingFiles.id, file.id)).for('update');
      const [{ last }] = await tx.select({ last: max(fileRequests.round) }).from(fileRequests).where(eq(fileRequests.fileId, file.id));
      const round = (last ?? 0) + 1;
      const rows = await tx
        .insert(fileRequests)
        .values(items.map((i) => ({ fileId: file.id, round, askedBy: user.id, kind: i.kind, documentKind: i.kind === 'document' ? i.documentKind : null, note: i.note?.trim() || null })))
        .returning();
      await this.move(tx, file, 'waiting_on_applicant');
      return this.status.write(
        tx,
        rows.map((r) => ({ fileId: file.id, applicationId: file.applicationId, type: 'request.asked', actorId: user.id, actorRole: org.kind, requestId: r.id, details: { round, kind: r.kind, documentKind: r.documentKind } })),
      );
    });
    await this.audit.record('desk.request-asked', { actorId: user.id, subjectId: file.applicantId, details: { fileId: file.id, items: items.length } });
    await this.status.publish(events);
    return this.view(user, fileId);
  }

  async decide(user: User, fileId: string, decision: { approve: boolean; reason?: RejectionReasonCode; note?: string }) {
    const { file, org } = await this.fileForOfficer(user, fileId);
    this.check('decide', file);
    if (!decision.approve && !decision.reason) throw new BadRequestException('reason-required');
    const event: NewFileEvent = decision.approve
      ? { fileId: file.id, applicationId: file.applicationId, type: 'decision.approved', actorId: user.id, actorRole: org.kind }
      : { fileId: file.id, applicationId: file.applicationId, type: 'decision.rejected', actorId: user.id, actorRole: org.kind, details: { reason: decision.reason! } };
    const events = await this.db.transaction(async (tx) => {
      await this.move(tx, file, decision.approve ? 'approved' : 'rejected', {
        decidedAt: new Date(),
        rejectionReason: decision.approve ? null : decision.reason!,
        rejectionNote: decision.approve ? null : decision.note?.trim() || null,
      });
      return this.status.write(tx, [event]);
    });
    await this.audit.record('desk.decision-recorded', { actorId: user.id, subjectId: file.applicantId, details: { fileId: file.id, approved: decision.approve } });
    await this.status.publish(events);
    return this.view(user, fileId);
  }

  async publishOffer(user: User, fileId: string, terms: BankTerms) {
    const { file, org } = await this.fileForOfficer(user, fileId);
    this.check('offer', file);
    if (terms.firstDue < today()) throw new BadRequestException('first-payment-in-past');
    const budget = slowMonth(await this.incomes.summaryFor(file.applicationId, file.applicantId));
    const events = await this.db.transaction(async (tx) => {
      await this.move(tx, file, 'offer_pending', {});
      const [offer] = await tx.insert(bankOffers).values({ fileId, terms, slowMonth: budget }).returning({ id: bankOffers.id });
      return this.status.write(tx, [{ fileId, applicationId: file.applicationId, type: 'offer.published', actorId: user.id, actorRole: org.kind, details: { offerId: offer.id } }]);
    });
    await this.audit.record('offer.published', { actorId: user.id, subjectId: file.applicantId, details: { fileId } });
    await this.status.publish(events);
    return this.view(user, fileId);
  }

  async loanGiven(user: User, fileId: string, loan: { amount: number; on: string }) {
    const { file, org } = await this.fileForOfficer(user, fileId);
    this.check('loan', file);
    const offer = await this.status.latestOffer(file.id);
    if (!offer?.accepted || loan.amount !== offer.terms.principal) throw new ConflictException('amount-must-match-accepted-offer');
    if (offer.respondedAt && loan.on < dateOf(offer.respondedAt)) throw new BadRequestException('date-before-acceptance');
    if (loan.on > today()) throw new BadRequestException('date-in-future');
    // Not before the file reached the branch: a backdated loan would make every repayment checkpoint due at once.
    if (loan.on < dateOf(file.receivedAt)) throw new BadRequestException('date-before-received');
    const events = await this.db.transaction(async (tx) => {
      await this.move(tx, file, 'loan_given', { loanAmount: loan.amount, loanGivenOn: loan.on });
      return this.status.write(tx, [{ fileId: file.id, applicationId: file.applicationId, type: 'loan.given', actorId: user.id, actorRole: org.kind, details: { amount: loan.amount, on: loan.on } }]);
    });
    await this.audit.record('desk.loan-given', { actorId: user.id, subjectId: file.applicantId, details: { fileId: file.id } });
    await this.status.publish(events);
    return this.view(user, fileId);
  }

  async subsidy(user: User, fileId: string, input: { stage: 'approved' | 'released'; amount?: number; on: string }) {
    const { file, org } = await this.fileForOfficer(user, fileId);
    this.check(input.stage === 'approved' ? 'subsidy_approve' : 'subsidy_release', file);
    if (input.on > today()) throw new BadRequestException('date-in-future');
    if (input.on < dateOf(file.receivedAt)) throw new BadRequestException('date-before-received');
    if (input.stage === 'released' && file.subsidyApprovedOn && input.on < file.subsidyApprovedOn) throw new BadRequestException('date-before-approval');
    if (input.stage === 'approved' && !input.amount) throw new BadRequestException('amount-required');
    const events = await this.db.transaction(async (tx) => {
      if (input.stage === 'approved') {
        await this.move(tx, file, 'subsidy_approved', { subsidyAmount: input.amount!, subsidyApprovedOn: input.on });
        return this.status.write(tx, [{ fileId: file.id, applicationId: file.applicationId, type: 'subsidy.approved', actorId: user.id, actorRole: org.kind, details: { amount: input.amount!, on: input.on } }]);
      }
      await this.move(tx, file, 'subsidy_released', { subsidyReleasedOn: input.on });
      return this.status.write(tx, [{ fileId: file.id, applicationId: file.applicationId, type: 'subsidy.released', actorId: user.id, actorRole: org.kind, details: { amount: file.subsidyAmount, on: input.on } }]);
    });
    await this.audit.record('desk.subsidy-recorded', { actorId: user.id, subjectId: file.applicantId, details: { fileId: file.id, stage: input.stage } });
    await this.status.publish(events);
    return this.view(user, fileId);
  }

  /** Repayment at 3, 6 or 12 months: only with the applicant's consent, and only once that much time has passed. */
  async repayment(user: User, fileId: string, input: { months: 3 | 6 | 12; outcome: 'on_time' | 'late' }) {
    const { file, org } = await this.fileForOfficer(user, fileId);
    this.check('repayment', file);
    if (!file.repaymentConsentAt) throw new ConflictException('no-repayment-consent');
    const start = file.loanGivenOn ?? file.subsidyReleasedOn;
    if (!start || !dueCheckpoints(start, []).includes(input.months)) throw new ConflictException('checkpoint-not-due');
    const events = await this.db.transaction(async (tx) => {
      const inserted = await tx
        .insert(repaymentRecords)
        .values({ fileId: file.id, months: input.months, outcome: input.outcome, recordedBy: user.id })
        .onConflictDoNothing()
        .returning();
      if (!inserted.length) throw new ConflictException('already-recorded');
      return this.status.write(tx, [{ fileId: file.id, applicationId: file.applicationId, type: 'repayment.recorded', actorId: user.id, actorRole: org.kind, details: { months: input.months, outcome: input.outcome } }]);
    });
    await this.audit.record('desk.repayment-recorded', { actorId: user.id, subjectId: file.applicantId, details: { fileId: file.id, months: input.months } });
    await this.status.publish(events);
    return this.view(user, fileId);
  }

  // ---------------------------------------------------------------------------
  // Admin set-up: organisations, who works where, and the routing table.

  listOrganisations(user: User) {
    this.requireAdmin(user);
    return Promise.all([
      this.db.select().from(organisations).orderBy(asc(organisations.kind), asc(organisations.name)),
      this.db.select().from(routingRules).orderBy(asc(routingRules.routeKey)),
      this.db.select({ id: lendingFiles.id, routeKey: lendingFiles.schemeId, path: lendingFiles.path, district: lendingFiles.district }).from(lendingFiles).where(eq(lendingFiles.status, 'unrouted')),
    ]).then(([orgs, routes, unrouted]) => ({ organisations: orgs, routes, unrouted }));
  }

  async addOrganisation(user: User, input: { kind: OrganisationKind; code: string; name: string; district: string | null }) {
    this.requireAdmin(user);
    const [row] = await this.db.insert(organisations).values(input).onConflictDoNothing().returning();
    if (!row) throw new ConflictException('code-taken');
    await this.audit.record('desk.organisation-added', { actorId: user.id, details: { organisationId: row.id, kind: row.kind } });
    return row;
  }

  async addMember(user: User, input: { email: string; organisationCode: string }) {
    this.requireAdmin(user);
    const org = await this.orgByCode(input.organisationCode);
    const [staff] = await this.db.select().from(users).where(and(eq(users.email, input.email.toLowerCase()), isNull(users.deletedAt)));
    if (!staff) throw new NotFoundException('No staff account with that email.');
    if (staff.role !== org.kind) throw new ConflictException('role-does-not-match');
    await this.db
      .insert(staffMemberships)
      .values({ userId: staff.id, organisationId: org.id })
      .onConflictDoUpdate({ target: staffMemberships.userId, set: { organisationId: org.id } });
    await this.audit.record('desk.member-added', { actorId: user.id, subjectId: staff.id, details: { organisationId: org.id } });
    return { userId: staff.id, organisation: orgView(org) };
  }

  async addRoute(user: User, input: { routeKey: string; district: string | null; organisationCode: string }) {
    this.requireAdmin(user);
    const org = await this.orgByCode(input.organisationCode);
    const existing = (await this.db.select().from(routingRules).where(eq(routingRules.routeKey, input.routeKey))).find((r) => r.district === input.district);
    if (existing) await this.db.update(routingRules).set({ organisationId: org.id }).where(eq(routingRules.id, existing.id));
    else await this.db.insert(routingRules).values({ routeKey: input.routeKey, district: input.district, organisationId: org.id });
    await this.audit.record('desk.route-saved', { actorId: user.id, details: { routeKey: input.routeKey, district: input.district, organisationId: org.id } });
    return { routed: await this.reroute() };
  }

  /** Sends waiting ("unrouted") files on, now that a rule may match. Returns how many moved. */
  async reroute() {
    const waiting = await this.db.select().from(lendingFiles).where(eq(lendingFiles.status, 'unrouted'));
    let moved = 0;
    for (const file of waiting) {
      const facts = await this.interview.getFacts(file.applicantId);
      const choice = { path: file.path, schemeId: file.schemeId ?? undefined };
      const keys = routeKeys(choice);
      const rule = pickRoute(await this.db.select().from(routingRules).where(inArray(routingRules.routeKey, keys)), keys, file.district ?? (typeof facts.district === 'string' ? facts.district : null));
      if (!rule) continue;
      const [org] = await this.db.select().from(organisations).where(eq(organisations.id, rule.organisationId));
      const events = await this.db.transaction(async (tx) => {
        // Only if it is still waiting: two route changes at once must not move a file an officer has started on.
        const moved = await tx
          .update(lendingFiles)
          .set({ organisationId: org.id, desk: org.kind, status: 'received', receivedAt: new Date(), updatedAt: new Date() })
          .where(and(eq(lendingFiles.id, file.id), eq(lendingFiles.status, 'unrouted')))
          .returning({ id: lendingFiles.id });
        if (!moved.length) return [];
        return this.status.write(tx, [{ fileId: file.id, applicationId: file.applicationId, type: 'file.received', actorRole: 'system', details: { organisationId: org.id, desk: org.kind } }]);
      });
      if (!events.length) continue;
      await this.status.publish(events);
      moved++;
    }
    return moved;
  }

  // ---------------------------------------------------------------------------

  private requireAdmin(user: User) {
    if (user.role !== 'admin') throw new ForbiddenException('Not allowed for your role.');
  }

  private async orgByCode(code: string) {
    const [org] = await this.db.select().from(organisations).where(eq(organisations.code, code));
    if (!org) throw new NotFoundException('No such organisation.');
    return org;
  }

  /** The officer's branch or office. Lender and agency officers only, and only once an admin has added them to one. */
  async organisationOf(user: User): Promise<Organisation> {
    if (user.role !== 'lender' && user.role !== 'agency') throw new ForbiddenException('Not allowed for your role.');
    const [row] = await this.db.select({ org: organisations }).from(staffMemberships).innerJoin(organisations, eq(organisations.id, staffMemberships.organisationId)).where(eq(staffMemberships.userId, user.id));
    if (!row) throw new ForbiddenException('no-organisation');
    return row.org;
  }

  /** A file sent to the officer's own branch or office; any other file is "not found". */
  private async fileForOfficer(user: User, fileId: string) {
    const org = await this.organisationOf(user);
    const [file] = await this.db.select().from(lendingFiles).where(and(eq(lendingFiles.id, fileId), eq(lendingFiles.organisationId, org.id)));
    if (!file) throw new NotFoundException('No such file.');
    return { file, org };
  }

  private check(action: DeskAction, file: FileRow) {
    if (!canDo(action, file.status, file.desk)) throw new ConflictException({ message: 'not-allowed-now', status: file.status });
  }

  /** Moves the file on, guarding against two officers acting at once (the status must still be what we read). */
  private async move(tx: Parameters<Parameters<Database['transaction']>[0]>[0], file: FileRow, to: LendingFileStatus, set: Partial<typeof lendingFiles.$inferInsert> = {}) {
    const moved = await tx
      .update(lendingFiles)
      .set({ ...set, status: to, updatedAt: new Date() })
      .where(and(eq(lendingFiles.id, file.id), eq(lendingFiles.status, file.status)))
      .returning({ id: lendingFiles.id });
    if (!moved.length) throw new ConflictException('file-changed');
  }

  private async income(file: FileRow) {
    try {
      const s = await this.incomes.summaryFor(file.applicationId, file.applicantId);
      if (s.status === 'none') return null;
      return {
        status: s.status,
        trust: s.trust,
        source: s.source,
        monthlyIncome: s.monthlyIncome,
        weakestMonth: s.weakestMonth,
        moneyOut: s.moneyOut,
        payers: s.payers,
        months: s.months,
        safeInstalment: s.safeInstalment,
        safeLoanAmount: s.safeLoanAmount,
        reasons: s.reasons.map((r: Reason) => ({ id: r.id, tone: r.tone, text: r.text })),
      };
    } catch (error) {
      this.logger.warn(`Income summary unavailable: ${error instanceof Error ? error.name : 'unknown'}`);
      return null;
    }
  }

  private async schemeNames() {
    return new Map((await this.schemes.liveSchemes()).map((s) => [s.data.id, s.data.name.en]));
  }
}

function orgView(org: Organisation) {
  return { id: org.id, kind: org.kind, code: org.code, name: org.name, district: org.district };
}

function loanAmountOf(snapshot: Record<string, unknown>): number | null {
  const facts = (snapshot.data as { facts?: Record<string, unknown> } | undefined)?.facts;
  return typeof facts?.loan_amount === 'number' ? facts.loan_amount : null;
}

/** Which of the 3, 6 and 12-month checkpoints have come, given the date the money was given (YYYY-MM-DD). */
export function dueCheckpoints(start: string | null, done: number[], now = new Date()): number[] {
  if (!start) return [];
  const [y, m, d] = start.split('-').map(Number);
  return [3, 6, 12].filter((months) => !done.includes(months) && new Date(Date.UTC(y, m - 1 + months, d)) <= now);
}
