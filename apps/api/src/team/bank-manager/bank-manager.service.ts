import Anthropic from '@anthropic-ai/sdk';
import { ConflictException, Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import { ApplicationFileService } from '../../application-file/application-file.service.js';
import { AuditService } from '../../audit/audit.service.js';
import { ConsentService } from '../../consent/consent.service.js';
import type { Database } from '../../db/database.js';
import { applications, teamReports, type TeamStatus } from '../../db/schema.js';
import { UsersRepository } from '../../users/users.repository.js';
import type { User } from '../../users/user.js';
import { buildFilePack, describeRefs } from './file-input.js';
import { ManagerFailedError, type BankManager } from './manager.js';
import type { BankManagerReport } from './types.js';

export const BANK_MANAGER = Symbol('BANK_MANAGER');

const AGENT = 'bank_manager' as const;
/** A run that started longer ago than this is taken to have died (the server restarted mid-run). */
const STALE_RUN_MS = 10 * 60_000;

/**
 * Wait this long after the file last changed before reviewing. Longer than the income detective's: the file changes
 * as the owner adds things, and each review reads all of it. "Review now" on the card skips the wait.
 */
const debounceMs = () => Number(process.env.BANK_MANAGER_DEBOUNCE_MS ?? 45_000);

type File = Awaited<ReturnType<ApplicationFileService['view']>>;
export type BankManagerView = Awaited<ReturnType<BankManagerService['view']>>;

/**
 * The mock bank manager: before the owner approves the application file, it reviews the whole file the way a strict
 * branch manager would. It runs on its own when the file changes (it waits for every needed document and for the income
 * detective's story), and never
 * after sending. It only advises: it never changes the file, a number or eligibility, and never blocks approving or sending.
 */
@Injectable()
export class BankManagerService implements OnModuleDestroy {
  private readonly logger = new Logger(BankManagerService.name);
  /** The pending run per application, with the file digest it was scheduled for. */
  private readonly timers = new Map<string, { timer: NodeJS.Timeout; digest: string }>();
  private readonly running = new Set<string>();

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly files: ApplicationFileService,
    private readonly users: UsersRepository,
    private readonly consent: ConsentService,
    private readonly audit: AuditService,
    @Inject(BANK_MANAGER) private readonly manager: BankManager | null,
  ) {}

  onModuleDestroy() {
    for (const t of this.timers.values()) clearTimeout(t.timer);
    this.timers.clear();
  }

  /** The review, for the applicant or the helper acting for them. Starts the wait for a run if one is due. */
  async view(applicationId: string, user: User) {
    const file = await this.fileFor(applicationId, user);
    const row = file ? await this.row(applicationId) : null;
    const current = !!file && !!row && row.inputDigest === file.digest;
    // The owner hasn't said yes to AI: no review is written or shown, and the screen says how to turn it on.
    const aiOff = !!file && !!this.manager && !(await this.ownerAllowsAi(applicationId));
    let status: TeamStatus | 'none' | 'sent' = this.running.has(applicationId) ? 'running' : (row?.status ?? 'waiting');
    if (!file) status = 'none';
    else if (!this.manager || aiOff) status = 'off';
    // Nothing runs after sending.
    else if (file.sentAt) status = 'sent';
    // The review page opens only once every needed document is in: until then, no review.
    else if (status !== 'running' && file.missing.length > 0) status = 'waiting';
    else if (status === 'running' && row?.startedAt && Date.now() - row.startedAt.getTime() > STALE_RUN_MS) {
      // A run that never finished (the server restarted): start again.
      status = 'waiting';
      await this.db.update(teamReports).set({ status: 'waiting', inputDigest: '', updatedAt: new Date() }).where(eq(teamReports.id, row.id));
      this.schedule(applicationId, file.digest, 0);
    } else if (status !== 'running' && !(current && (status === 'done' || status === 'failed'))) {
      // The file changed since the last review (or there is none yet): a review is due, once the income detective is done.
      status = 'waiting';
      if (!file.storyWorking) this.schedule(applicationId, file.digest);
    }
    const report = status === 'none' || aiOff ? null : ((row?.report as BankManagerReport | null | undefined) ?? null);
    return {
      agent: AGENT,
      status,
      /** The last review, also while a new one is due or being written (the screen says it is being updated). */
      report,
      /** Whether the review is about the file as it is now. */
      current,
      /** Needed documents are still missing: the review waits until every one is in. */
      waitingForDocuments: status === 'waiting' && !!file && file.missing.length > 0,
      /** The income detective is still writing its story into the file: the review waits for it. */
      waitingForStory: status === 'waiting' && !!file?.storyWorking && file.missing.length === 0,
      /** Off because the owner hasn't said yes to AI (not because the server has it off). */
      aiOff,
      error: status === 'failed' ? (row?.error ?? null) : null,
      finishedAt: row?.finishedAt ?? null,
    };
  }

  /** Review now, without waiting (after a failure, or when the owner doesn't want to wait). */
  async rerun(applicationId: string, user: User) {
    const file = await this.fileFor(applicationId, user);
    if (!file) throw new ConflictException('choose-first');
    if (file.sentAt) throw new ConflictException('file-not-editable');
    if (file.missing.length > 0) return this.view(applicationId, user);
    const row = await this.row(applicationId);
    if (row && !this.running.has(applicationId)) await this.db.update(teamReports).set({ inputDigest: '', updatedAt: new Date() }).where(eq(teamReports.id, row.id));
    this.schedule(applicationId, file.digest, 0);
    return this.view(applicationId, user);
  }

  /** Reviews the file after a wait. A new digest restarts the wait; the same digest keeps the wait already going. */
  schedule(applicationId: string, digest: string, delay = debounceMs()) {
    if (!this.manager) return;
    const pending = this.timers.get(applicationId);
    if (pending && pending.digest === digest && delay > 0) return;
    clearTimeout(pending?.timer);
    const timer = setTimeout(() => {
      this.timers.delete(applicationId);
      this.runReview(applicationId).catch((error) => this.logger.error(`Bank manager run failed: ${error instanceof Error ? error.name : 'error'}`));
    }, delay);
    timer.unref?.();
    this.timers.set(applicationId, { timer, digest });
  }

  /**
   * One review. Safe to call at any time: it does nothing when nothing changed, after sending, without consent,
   * while the income detective is still writing, or while another review of the same application is going.
   */
  async runReview(applicationId: string): Promise<'ran' | 'skipped' | 'failed'> {
    // Claimed before anything is awaited, so two calls at once can't both run.
    if (!this.manager || this.running.has(applicationId)) return 'skipped';
    this.running.add(applicationId);
    try {
      return await this.review(applicationId, this.manager);
    } finally {
      this.running.delete(applicationId);
    }
  }

  private async review(applicationId: string, manager: BankManager): Promise<'ran' | 'skipped' | 'failed'> {
    const [application] = await this.db.select().from(applications).where(eq(applications.id, applicationId));
    if (!application || application.closedAt) return 'skipped';
    const user = await this.users.findById(application.userId);
    if (!user || !(await this.consent.aiAllowed(user.id))) return 'skipped';
    const file = await this.fileFor(applicationId, user).catch(() => null);
    if (!file || file.sentAt || file.missing.length > 0) return 'skipped';
    if (file.storyWorking) {
      // The income detective's story is about to join the file: review the file with it.
      this.schedule(applicationId, file.digest);
      return 'skipped';
    }
    const row = await this.row(applicationId);
    if (row?.inputDigest === file.digest && row.status !== 'failed' && row.status !== 'waiting') return 'skipped';
    if (row?.status === 'running' && row.startedAt && Date.now() - row.startedAt.getTime() < STALE_RUN_MS) return 'skipped';

    try {
      await this.save(applicationId, { status: 'running', inputDigest: file.digest, startedAt: new Date(), error: null });
      const result = await manager.run(buildFilePack(file.sections, file.missing, user.language));
      const refs = [...result.review.objections.flatMap((o) => o.about), ...result.review.strengths.flatMap((s) => s.about)];
      const report: BankManagerReport = { ...result.review, language: user.language, cited: describeRefs(file.sections, refs) };
      await this.save(applicationId, { status: 'done', report, conversation: result.conversation, finishedAt: new Date() });
      await this.audit.record('team.ran', {
        subjectId: user.id,
        details: { applicationId, agent: AGENT, verdict: report.verdict, objections: report.objections.length, questions: report.questions.length },
      });
      return 'ran';
    } catch (error) {
      const code = error instanceof ManagerFailedError ? error.message : error instanceof Error ? error.name : 'error';
      await this.save(applicationId, { status: 'failed', error: code, finishedAt: new Date() });
      await this.audit.record('team.failed', { subjectId: user.id, details: { applicationId, agent: AGENT, error: code } });
      // The API's own message says what it refused (a bad request, an overload); it holds no applicant data.
      const detail = error instanceof Anthropic.APIError ? ` ${error.status ?? ''} ${error.message.slice(0, 300)}` : '';
      this.logger.warn(`Bank manager failed on an application: ${code}${detail}`);
      return 'failed';
    }
  }

  /**
   * The file exactly as the owner would approve it, read through the file's own read-only view (which checks the
   * applicant, the notice and the application). null before a scheme or loan is chosen: there is no file yet.
   */
  private async fileFor(applicationId: string, user: User): Promise<File | null> {
    try {
      return await this.files.view(applicationId, user);
    } catch (error) {
      if (error instanceof ConflictException && error.message === 'choose-first') return null;
      throw error;
    }
  }

  private async ownerAllowsAi(applicationId: string) {
    const [application] = await this.db.select({ userId: applications.userId }).from(applications).where(eq(applications.id, applicationId));
    return !!application && (await this.consent.aiAllowed(application.userId));
  }

  private async row(applicationId: string) {
    const [row] = await this.db
      .select()
      .from(teamReports)
      .where(and(eq(teamReports.applicationId, applicationId), eq(teamReports.agent, AGENT)));
    return row ?? null;
  }

  private async save(applicationId: string, changes: Partial<typeof teamReports.$inferInsert>) {
    const values = { applicationId, agent: AGENT, status: 'waiting' as const, inputDigest: '', ...changes, updatedAt: new Date() };
    await this.db
      .insert(teamReports)
      .values(values)
      .onConflictDoUpdate({ target: [teamReports.applicationId, teamReports.agent], set: { ...changes, updatedAt: values.updatedAt } });
  }
}
