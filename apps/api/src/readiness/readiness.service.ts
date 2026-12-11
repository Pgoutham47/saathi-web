import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, lt, ne } from 'drizzle-orm';
import { fileIncome } from '../application-file/income.js';
import type { Database } from '../db/database.js';
import { applicationApprovals, lendingFiles, repaymentRecords } from '../db/schema.js';
import { ApplicationAccess } from '../documents/applicant.js';
import { DocumentsService } from '../documents/documents.service.js';
import { IncomeService } from '../income/income.service.js';
import { InterviewRepository } from '../interview/interview.repository.js';
import { LendingService } from '../lending/lending.service.js';
import type { User } from '../users/user.js';
import { DOCUMENT_REQUIREMENTS_LEFT_OUT, inputsFrom, type ScoreSource } from './inputs.js';
import { ProxyGuardError } from './proxy-guard.js';
import { scoreReadiness, type ReadinessScore } from './score.js';
import { snapshotData, sourceFromSnapshot } from './snapshot.js';

/**
 * Where the score is shown. A sent file is scored from the exact file the applicant approved (so the officer and the
 * applicant see the same score, and it never changes later); before sending, from the applicant's answers as they are now.
 */
@Injectable()
export class ReadinessService {
  private readonly logger = new Logger(ReadinessService.name);

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly access: ApplicationAccess,
    private readonly documents: DocumentsService,
    private readonly interview: InterviewRepository,
    private readonly incomes: IncomeService,
    private readonly lending: LendingService,
  ) {}

  /** The applicant's own score: of the sent file once sent, otherwise of the file as it is now. */
  async forApplicant(applicationId: string, user: User) {
    const application = await this.access.chosen(applicationId, user);
    const [sent] = await this.db.select().from(lendingFiles).where(eq(lendingFiles.applicationId, application.id));
    if (sent) return { sent: true, ...(await this.forFile(sent)) };

    const [facts, loans, checklist, income] = await Promise.all([
      this.interview.getFacts(user.id),
      this.interview.listLoans(user.id),
      this.documents.checklist(application.id, application.choice, user.id),
      this.incomes.summaryFor(application.id, user.id).then(fileIncome, () => null),
    ]);
    const counted = checklist.state.filter((s) => s.requirement.required && s.status !== 'income_step' && !DOCUMENT_REQUIREMENTS_LEFT_OUT.includes(s.requirement.id));
    const source: ScoreSource = {
      facts,
      loans,
      income,
      documents: { needed: counted.length, done: counted.filter((s) => s.status === 'done').length },
      repayments: await this.repaymentsBefore(user.id, null, new Date()),
    };
    return { sent: false, ...this.score(source) };
  }

  /** The score on the lender's or agency's file view: only for a file sent to the officer's own branch or office. */
  async forOfficer(fileId: string, user: User) {
    const org = await this.lending.organisationOf(user);
    const [file] = await this.db.select().from(lendingFiles).where(and(eq(lendingFiles.id, fileId), eq(lendingFiles.organisationId, org.id)));
    if (!file) throw new NotFoundException('No such file.');
    return this.forFile(file);
  }

  /** The score of a sent file, from its approved snapshot and the repayments recorded before it was received. */
  async forFile(file: typeof lendingFiles.$inferSelect): Promise<ReadinessScore> {
    const [approval] = await this.db.select({ snapshot: applicationApprovals.snapshot }).from(applicationApprovals).where(eq(applicationApprovals.id, file.approvalId));
    const repayments = await this.repaymentsBefore(file.applicantId, file.id, file.receivedAt);
    return this.score(sourceFromSnapshot(snapshotData(approval?.snapshot), repayments));
  }

  private score(source: ScoreSource): ReadinessScore {
    try {
      return scoreReadiness(inputsFrom(source));
    } catch (error) {
      // The proxy guard refused: never show a score that could have used a protected attribute. Fails loudly.
      if (error instanceof ProxyGuardError) this.logger.error(error.message);
      throw error;
    }
  }

  /** Repayment checkpoints on the applicant's other files, recorded before `before`. */
  private async repaymentsBefore(applicantId: string, exceptFileId: string | null, before: Date) {
    const rows = await this.db
      .select({ outcome: repaymentRecords.outcome })
      .from(repaymentRecords)
      .innerJoin(lendingFiles, eq(lendingFiles.id, repaymentRecords.fileId))
      .where(and(eq(lendingFiles.applicantId, applicantId), lt(repaymentRecords.recordedAt, before), exceptFileId ? ne(lendingFiles.id, exceptFileId) : undefined));
    return { onTime: rows.filter((r) => r.outcome === 'on_time').length, late: rows.filter((r) => r.outcome === 'late').length };
  }
}
