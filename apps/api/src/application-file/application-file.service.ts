import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, isNotNull, isNull } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import { PhoneCodeService } from '../auth/phone-code.service.js';
import type { Database } from '../db/database.js';
import { applicationApprovals, groups, lendingFiles, udyamRegistrations, users } from '../db/schema.js';
import { ApplicationAccess } from '../documents/applicant.js';
import { DocumentsService } from '../documents/documents.service.js';
import { IncomeService } from '../income/income.service.js';
import { LendingService } from '../lending/lending.service.js';
import { InterviewRepository, type Application } from '../interview/interview.repository.js';
import { SchemesService } from '../schemes/schemes.service.js';
import { TeamService } from '../team/team.service.js';
import type { User } from '../users/user.js';
import { buildFile, readAloud } from './file-builder.js';
import { loadGroupFileInfo } from '../groups/group-file.js';
import { fileIncome, type FileIncome } from './income.js';
import { portalFor } from './portal-steps.js';
import { normaliseUdyam, UDYAM_GUIDE } from './udyam.js';

type Chosen = Application & { choice: NonNullable<Application['choice']> };

/** The code that lets a helper send: only for this application and this exact approved file. It can't sign anyone in. */
const sendKey = (applicationId: string, digest: string) => `file-send:${applicationId}:${digest.slice(0, 16)}`;
const sentByHelper = (user: User) => user.actingBy?.as === 'helper';

/**
 * The application file: everything in one place, the applicant's yes to it, and sending.
 * Nothing is sent without a yes to the exact file as it is now: any change after the yes needs a new yes.
 */
@Injectable()
export class ApplicationFileService {
  private readonly logger = new Logger(ApplicationFileService.name);

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly access: ApplicationAccess,
    private readonly documents: DocumentsService,
    private readonly interview: InterviewRepository,
    private readonly schemes: SchemesService,
    private readonly audit: AuditService,
    private readonly incomes: IncomeService,
    private readonly lending: LendingService,
    private readonly codes: PhoneCodeService,
    private readonly team: TeamService,
  ) {}

  async view(id: string, user: User) {
    const application = await this.access.chosen(id, user);
    const file = await this.build(application, user);
    const approvals = await this.approvals(application.id);
    const latest = approvals[0];
    // The income detective is still writing (or due to): its story joins the file when done, which needs a new yes.
    const storyWorking = !approvals.some((a) => a.sentAt) && !file.data.incomeStory && (await this.team.storyFor(application.id)).working;
    const sent = approvals.find((a) => a.sentAt);
    // Sent, but no bank branch or office is set up for this scheme and district yet: the file waits for an admin to route it.
    const waitingForOffice = sent ? (await this.db.select({ id: lendingFiles.id }).from(lendingFiles)
      .where(and(eq(lendingFiles.applicationId, application.id), eq(lendingFiles.status, 'unrouted')))).length > 0 : false;
    return {
      applicationId: application.id,
      language: user.language,
      sections: file.sections,
      digest: file.digest,
      missing: file.missing,
      incomeAdded: file.data.income !== null,
      canApprove: file.missing.length === 0 && !sent,
      approval: latest ? { approvedAt: latest.approvedAt, current: latest.digest === file.digest } : null,
      sentAt: sent?.sentAt ?? null,
      waitingForOffice,
      storyWorking,
      readAloud: readAloud(file.sections, user.language),
    };
  }

  /** The applicant's yes to the file they were shown (its digest). */
  async approve(id: string, user: User, digest: string) {
    const application = await this.access.chosen(id, user);
    const file = await this.build(application, user);
    if ((await this.approvals(application.id)).some((a) => a.sentAt)) throw new ConflictException('already-sent');
    if (digest !== file.digest) throw new ConflictException('file-changed');
    if (file.missing.length) throw new ConflictException({ message: 'documents-missing', missing: file.missing });
    await this.db.insert(applicationApprovals).values({
      applicationId: application.id,
      userId: user.id,
      digest: file.digest,
      language: user.language,
      snapshot: { sections: file.sections, data: file.data },
    });
    await this.audit.record('file.approved', { actorId: user.id, details: { applicationId: application.id, digest: file.digest.slice(0, 16) } });
    return this.view(id, user);
  }

  /**
   * Sends the file on. Refused unless the applicant approved this exact file. In phase 3 sending records that the
   * file is ready for the lender or agency; phase 4 delivers it to their dashboard. The agent can only send through here.
   */
  async send(id: string, user: User, code?: string) {
    const application = await this.access.chosen(id, user);
    const file = await this.build(application, user);
    const approvals = await this.approvals(application.id);
    if (approvals.some((a) => a.sentAt)) throw new ConflictException('already-sent');
    const approval = approvals[0];
    if (!approval || approval.digest !== file.digest) throw new ConflictException('approval-required');
    // An approval given before something was found missing (e.g. income proof) doesn't let an incomplete file go out.
    if (file.missing.length) throw new ConflictException({ message: 'documents-missing', missing: file.missing });
    // A helper sends only with the applicant's own yes to this send: the code that went to the applicant's phone.
    if (sentByHelper(user)) {
      if (!code) throw new ForbiddenException('applicant-code-required');
      if (!(await this.codes.verify(sendKey(application.id, approval.digest), code))) throw new UnauthorizedException('wrong-code');
    }
    // Only one send wins: the update is guarded on "not sent yet".
    const [sent] = await this.db
      .update(applicationApprovals)
      .set({ sentAt: new Date() })
      .where(and(eq(applicationApprovals.id, approval.id), isNull(applicationApprovals.sentAt)))
      .returning();
    if (!sent) throw new ConflictException('already-sent');
    // Phase 4: deliver the approved file to the lender branch or agency office for this scheme and district (null: no route yet).
    let sentTo: Awaited<ReturnType<LendingService['deliver']>>;
    try {
      sentTo = await this.lending.deliver({ applicationId: application.id, approvalId: approval.id, applicantId: user.id, choice: application.choice });
    } catch (e) {
      // Not delivered: undo "sent" so the applicant can try again.
      await this.db.update(applicationApprovals).set({ sentAt: null }).where(eq(applicationApprovals.id, approval.id));
      throw e;
    }
    await this.audit.record('file.sent', { actorId: user.id, details: { applicationId: application.id, digest: approval.digest.slice(0, 16) } });
    return { sentAt: sent.sentAt, sentTo };
  }

  /**
   * A helper asks to send: a code goes to the applicant's phone, for this application and the file they approved.
   * The applicant reads it out (or types it on their own phone) to say yes to this send.
   */
  async sendCode(id: string, user: User) {
    if (!sentByHelper(user)) throw new ForbiddenException('only-for-helpers');
    const application = await this.access.chosen(id, user);
    const file = await this.build(application, user);
    const approvals = await this.approvals(application.id);
    if (approvals.some((a) => a.sentAt)) throw new ConflictException('already-sent');
    const approval = approvals[0];
    if (!approval || approval.digest !== file.digest) throw new ConflictException('approval-required');
    // The code goes to the applicant's own phone; a group account has none, so it goes to the group's leader.
    const { devCode } = await this.codes.send(sendKey(application.id, approval.digest), await this.applicantPhone(user.id));
    await this.audit.record('file.send-code-sent', { actorId: user.id, details: { applicationId: application.id } });
    return { sent: true, ...(devCode ? { devCode } : {}) };
  }

  /** The phone that says yes for this applicant: their own, or for a group account, the group leader's. */
  private async applicantPhone(applicantId: string) {
    const [own] = await this.db.select({ phone: users.phone }).from(users).where(eq(users.id, applicantId));
    if (own?.phone) return own.phone;
    const [leader] = await this.db
      .select({ phone: users.phone })
      .from(groups)
      .innerJoin(users, eq(users.id, groups.leaderId))
      .where(and(eq(groups.applicantId, applicantId), isNull(groups.deletedAt)));
    if (!leader?.phone) throw new ConflictException('no-phone-for-code');
    return leader.phone;
  }

  async portal(id: string, user: User) {
    const application = await this.access.chosen(id, user);
    const scheme = await this.scheme(application);
    const file = await this.build(application, user);
    const approvals = await this.approvals(application.id);
    const keep = new Set(['applicant', 'path', 'loan', 'business', 'udyam']);
    return {
      ...portalFor(application.choice, scheme?.data.applyUrl),
      approved: approvals[0]?.digest === file.digest,
      details: file.sections.filter((s) => keep.has(s.id)),
    };
  }

  async udyam(id: string, user: User) {
    await this.access.mine(id, user);
    const [row] = await this.db.select().from(udyamRegistrations).where(eq(udyamRegistrations.userId, user.id));
    return { status: row?.status ?? null, number: row?.number ?? null, guide: UDYAM_GUIDE };
  }

  async saveUdyam(id: string, user: User, status: 'registered' | 'not_registered', rawNumber?: string) {
    await this.access.mine(id, user);
    let number: string | null = null;
    if (status === 'registered') {
      number = normaliseUdyam(rawNumber ?? '');
      if (!number) throw new BadRequestException('udyam-format');
    }
    await this.db
      .insert(udyamRegistrations)
      .values({ userId: user.id, status, number })
      .onConflictDoUpdate({ target: udyamRegistrations.userId, set: { status, number, updatedAt: new Date() } });
    await this.audit.record('udyam.saved', { actorId: user.id, details: { applicationId: id, status } });
    return this.udyam(id, user);
  }

  // ---------------------------------------------------------------------------

  private approvals(applicationId: string) {
    return this.db
      .select()
      .from(applicationApprovals)
      .where(eq(applicationApprovals.applicationId, applicationId))
      .orderBy(desc(applicationApprovals.approvedAt));
  }

  private async scheme(application: Chosen) {
    if (application.choice.path !== 'scheme') return undefined;
    return (await this.schemes.liveSchemes()).find((s) => s.data.id === application.choice.schemeId);
  }

  private async build(application: Chosen, user: User) {
    const [facts, loans, scheme, checklist, [udyam], income, story] = await Promise.all([
      this.interview.getFacts(user.id),
      this.interview.listLoans(user.id),
      this.scheme(application),
      this.documents.checklist(application.id, application.choice, user.id),
      this.db.select().from(udyamRegistrations).where(eq(udyamRegistrations.userId, user.id)),
      this.income(application.id, user.id),
      this.team.storyFor(application.id).then((s) => s.story),
    ]);
    // Phase 6: a group's own account carries its group's members and records into the file.
    const group = await loadGroupFileInfo(this.db, user.id);
    return buildFile({
      applicationId: application.id,
      applicant: { name: user.name, phone: user.phone },
      choice: application.choice,
      scheme: scheme ? { versionId: scheme.versionId, data: scheme.data } : undefined,
      facts,
      loans,
      checklist: checklist.state,
      udyam: udyam ? { status: udyam.status, number: udyam.number } : null,
      income,
      group,
      story,
    });
  }

  /** The income summary from the income proof step, once the applicant has added some proof. */
  private async income(applicationId: string, userId: string): Promise<FileIncome | null> {
    try {
      return fileIncome(await this.incomes.summaryFor(applicationId, userId));
    } catch (error) {
      // The file still opens; it shows "income proof not added yet" rather than failing.
      this.logger.warn(`Income summary unavailable: ${error instanceof Error ? error.name : 'unknown'}`);
      return null;
    }
  }

  /** For tests and later phases: has this application been sent? */
  async isSent(applicationId: string) {
    const [row] = await this.db
      .select({ id: applicationApprovals.id })
      .from(applicationApprovals)
      .where(and(eq(applicationApprovals.applicationId, applicationId), isNotNull(applicationApprovals.sentAt)));
    return !!row;
  }
}
