import Anthropic from '@anthropic-ai/sdk';
import { ConflictException, ForbiddenException, Inject, Injectable, Logger, NotFoundException, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import { ConsentService } from '../consent/consent.service.js';
import type { Database } from '../db/database.js';
import { applications, teamReports, type TeamStatus } from '../db/schema.js';
import { IncomeChanges } from '../income/income-changes.js';
import { IncomeRepository } from '../income/income.repository.js';
import { IncomeService } from '../income/income.service.js';
import { InterviewRepository } from '../interview/interview.repository.js';
import { UsersRepository } from '../users/users.repository.js';
import type { User } from '../users/user.js';
import { fileIncomeStory, type FileIncomeStory } from '../application-file/income-story.js';
import { DetectiveFailedError, MAX_QUESTIONS, type Detective } from './income-detective/detective.js';
import { buildEvidence, describeCited, inputDigest } from './income-detective/evidence.js';
import type { TeamQuestion } from './types.js';

export const DETECTIVE = Symbol('DETECTIVE');

/** Questions the detective may ask on one application, answered or not, so asking can't go on for ever. */
const MAX_ASKED = 6;
/** A run that started longer ago than this is taken to have died (the server restarted mid-run). */
const STALE_RUN_MS = 10 * 60_000;

/** Wait this long after a change before running, so several files added together make one run. */
const debounceMs = () => Number(process.env.TEAM_DEBOUNCE_MS ?? 15_000);

/**
 * Whether the detective may look at photos of records. Photos go to Claude (Anthropic, USA), so in production only
 * with TEAM_PHOTOS=claude; elsewhere (test data) unless TEAM_PHOTOS=none.
 */
export function photosAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.TEAM_PHOTOS === 'none') return false;
  return env.TEAM_PHOTOS === 'claude' || env.NODE_ENV !== 'production';
}

export type TeamView = Awaited<ReturnType<TeamService['view']>>;

/**
 * The agent team on one application. Today: the income detective, who reads the proof of income and writes the story
 * a bank officer needs, with its evidence. It runs on its own when the proof changes (and again when the owner answers
 * one of its questions). It only advises: it never changes a document, an answer, a number, or the file.
 */
@Injectable()
export class TeamService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TeamService.name);
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private readonly running = new Set<string>();
  private unsubscribe?: () => void;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly income: IncomeService,
    private readonly incomeRepo: IncomeRepository,
    private readonly interview: InterviewRepository,
    private readonly users: UsersRepository,
    private readonly consent: ConsentService,
    private readonly audit: AuditService,
    private readonly changes: IncomeChanges,
    @Inject(DETECTIVE) private readonly detective: Detective | null,
  ) {}

  onModuleInit() {
    this.unsubscribe = this.changes.subscribe((applicationId) => this.schedule(applicationId));
  }

  onModuleDestroy() {
    this.unsubscribe?.();
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
  }

  /** The team's work on an application, for the applicant or the helper acting for them. Starts a run if one is due. */
  async view(applicationId: string, user: User) {
    const application = await this.mine(applicationId, user);
    const [docs, row] = await Promise.all([this.incomeRepo.list(applicationId), this.row(applicationId)]);
    // The owner said no to AI (or hasn't said yes): nothing is sent, and the screen says how to turn it on.
    const aiOff = !!this.detective && !(await this.consent.aiAllowed(application.userId));
    const questions = row?.questions ?? [];
    let status: TeamStatus | 'none' = this.running.has(applicationId) ? 'running' : (row?.status ?? 'waiting');
    if (!docs.length) status = 'none';
    else if (!this.detective || aiOff) status = 'off';
    else if (status === 'running' && row?.startedAt && Date.now() - row.startedAt.getTime() > STALE_RUN_MS) {
      // A run that never finished (the server restarted): start again.
      status = 'waiting';
      await this.db.update(teamReports).set({ status: 'waiting', inputDigest: '', updatedAt: new Date() }).where(eq(teamReports.id, row.id));
      if (!this.timers.has(applicationId)) this.schedule(applicationId, 0);
    } else if (status !== 'running' && (!row || row.inputDigest !== inputDigest(docs, questions))) {
      // The proof changed since the last report (or there is none yet): a run is due.
      status = 'waiting';
      if (!this.timers.has(applicationId)) this.schedule(applicationId, 0);
    }
    return {
      agent: 'income_detective' as const,
      status,
      /** The last report, also while a new one is being written (the screen says it is being updated). */
      report: status === 'none' || aiOff ? null : (row?.report ?? null),
      questions: status === 'none' || aiOff ? [] : questions,
      error: status === 'failed' ? row?.error ?? null : null,
      finishedAt: row?.finishedAt ?? null,
      photos: photosAllowed(),
      /** Off because the owner hasn't said yes to AI (not because the server has it off). */
      aiOff,
    };
  }

  /**
   * For the application file: the detective's story if it is finished and about the proof as it is now, and whether
   * a run is due or going (so the owner can wait for it before saying yes). Read only.
   */
  async storyFor(applicationId: string): Promise<{ story: FileIncomeStory | null; working: boolean }> {
    if (!this.detective) return { story: null, working: false };
    // No yes to AI, no AI story in the file.
    const [application] = await this.db.select({ userId: applications.userId }).from(applications).where(eq(applications.id, applicationId));
    if (!application || !(await this.consent.aiAllowed(application.userId))) return { story: null, working: false };
    const [docs, row] = await Promise.all([this.incomeRepo.list(applicationId), this.row(applicationId)]);
    if (!docs.length) return { story: null, working: false };
    const current = !!row && row.inputDigest === inputDigest(docs, row.questions);
    if (row?.status === 'done' && current && row.report?.agent === 'income_detective' && row.finishedAt) {
      return { story: fileIncomeStory(row.report, row.questions, row.finishedAt), working: this.running.has(applicationId) };
    }
    // A failed run isn't waited for: the file goes without the story until someone runs it again.
    return { story: null, working: row?.status !== 'failed' || !current };
  }

  /** The owner (or helper) answers one of the detective's questions. The detective then looks again. */
  async answer(applicationId: string, user: User, questionId: string, answer: string) {
    await this.mine(applicationId, user);
    if (await this.interview.isSent(applicationId)) throw new ConflictException('file-not-editable');
    const row = await this.row(applicationId);
    const question = row?.questions.find((q) => q.id === questionId);
    if (!row || !question) throw new NotFoundException('No such question.');
    const text = answer.trim();
    const questions = row.questions.map((q) => (q.id === questionId ? { ...q, answer: text, answeredAt: new Date().toISOString() } : q));
    await this.db.update(teamReports).set({ questions, updatedAt: new Date() }).where(eq(teamReports.id, row.id));
    await this.audit.record('team.answered', { actorId: user.id, details: { applicationId, agent: 'income_detective', question: questionId } });
    this.schedule(applicationId, 0);
    return this.view(applicationId, user);
  }

  /** Run again now (after a failure, or if the helper wants a fresh look). */
  async rerun(applicationId: string, user: User) {
    await this.mine(applicationId, user);
    if (await this.interview.isSent(applicationId)) throw new ConflictException('file-not-editable');
    const row = await this.row(applicationId);
    if (row) await this.db.update(teamReports).set({ inputDigest: '', updatedAt: new Date() }).where(eq(teamReports.id, row.id));
    this.schedule(applicationId, 0);
    return this.view(applicationId, user);
  }

  /** Runs the detective after a short wait; a newer change restarts the wait. */
  schedule(applicationId: string, delay = debounceMs()) {
    if (!this.detective) return;
    clearTimeout(this.timers.get(applicationId));
    const timer = setTimeout(() => {
      this.timers.delete(applicationId);
      this.runDetective(applicationId).catch((error) => this.logger.error(`Income detective run failed: ${error instanceof Error ? error.name : 'error'}`));
    }, delay);
    timer.unref?.();
    this.timers.set(applicationId, timer);
  }

  /**
   * One run of the income detective. Safe to call at any time: it does nothing when nothing changed, when the file
   * was sent, when consent was withdrawn, or while another run on the same application is going.
   */
  async runDetective(applicationId: string): Promise<'ran' | 'skipped' | 'failed'> {
    // Claimed before anything is awaited, so two calls at once can't both run.
    if (!this.detective || this.running.has(applicationId)) return 'skipped';
    this.running.add(applicationId);
    let outcome: 'ran' | 'skipped' | 'failed' = 'skipped';
    try {
      outcome = await this.detect(applicationId, this.detective);
      return outcome;
    } finally {
      this.running.delete(applicationId);
      // The proof changed while it was running: look again.
      if (outcome !== 'skipped') {
        const [now, latest] = await Promise.all([this.incomeRepo.list(applicationId), this.row(applicationId)]);
        if (latest?.status === 'done' && now.length && inputDigest(now, latest.questions) !== latest.inputDigest) this.schedule(applicationId);
      }
    }
  }

  private async detect(applicationId: string, detective: Detective): Promise<'ran' | 'skipped' | 'failed'> {
    const [application] = await this.db.select().from(applications).where(eq(applications.id, applicationId));
    if (!application || application.closedAt) return 'skipped';
    if (await this.interview.isSent(applicationId)) return 'skipped';
    if (!(await this.consent.aiAllowed(application.userId))) return 'skipped';
    const user = await this.users.findById(application.userId);
    if (!user) return 'skipped';

    const [docs, row] = await Promise.all([this.incomeRepo.list(applicationId), this.row(applicationId)]);
    if (!docs.length) return 'skipped';
    const questions = row?.questions ?? [];
    const digest = inputDigest(docs, questions);
    if (row?.inputDigest === digest && row.status !== 'failed' && row.status !== 'waiting') return 'skipped';
    if (row?.status === 'running' && row.startedAt && Date.now() - row.startedAt.getTime() < STALE_RUN_MS) return 'skipped';

    try {
      await this.save(applicationId, { status: 'running', inputDigest: digest, startedAt: new Date(), error: null });
      const summary = await this.income.summaryFor(applicationId, user.id);
      const pack = buildEvidence(docs, summary, questions, user.language);
      const allowPhotos = photosAllowed();
      const result = await detective.run(pack, async (photoId) => {
        const meta = pack.photos.find((p) => p.id === photoId);
        if (!allowPhotos || !meta) return null;
        const file = await this.incomeRepo.file(applicationId, meta.documentId);
        return file ? { data: file.content, mimeType: file.mimeType } : null;
      });

      // Answered questions stay; unanswered ones are replaced by the new run's (it saw the same evidence).
      const kept = questions.filter((q) => q.answer !== null);
      const room = Math.max(0, Math.min(MAX_QUESTIONS, MAX_ASKED - kept.length));
      let next = questions.reduce((n, q) => Math.max(n, Number(q.id.slice(1)) || 0), 0);
      const asked: TeamQuestion[] = result.questions.slice(0, room).map((q) => ({ id: `a${++next}`, question: q.question, about: q.about, answer: null, answeredAt: null }));
      const cited = [...result.story.points.flatMap((p) => p.evidence), ...result.story.concerns.flatMap((c) => c.evidence), ...asked.flatMap((q) => q.about)];
      const report = { ...result.story, language: user.language, cited: describeCited(pack, cited, kept) };

      await this.save(applicationId, { status: 'done', report, questions: [...kept, ...asked], conversation: result.conversation, finishedAt: new Date() });
      await this.audit.record('team.ran', {
        subjectId: user.id,
        details: { applicationId, agent: 'income_detective', points: report.points.length, concerns: report.concerns.length, questions: asked.length },
      });
      return 'ran';
    } catch (error) {
      const code = error instanceof DetectiveFailedError ? error.message : error instanceof Error ? error.name : 'error';
      await this.save(applicationId, { status: 'failed', error: code, finishedAt: new Date() });
      await this.audit.record('team.failed', { subjectId: user.id, details: { applicationId, agent: 'income_detective', error: code } });
      // The API's own message says what it refused (a bad request, an overload); it holds no applicant data.
      const detail = error instanceof Anthropic.APIError ? ` ${error.status ?? ''} ${error.message.slice(0, 300)}` : '';
      this.logger.warn(`Income detective failed on an application: ${code}${detail}`);
      return 'failed';
    }
  }

  private async row(applicationId: string) {
    const [row] = await this.db
      .select()
      .from(teamReports)
      .where(and(eq(teamReports.applicationId, applicationId), eq(teamReports.agent, 'income_detective')));
    return row ?? null;
  }

  private async save(applicationId: string, changes: Partial<typeof teamReports.$inferInsert>) {
    const values = { applicationId, agent: 'income_detective' as const, status: 'waiting' as const, inputDigest: '', ...changes, updatedAt: new Date() };
    await this.db
      .insert(teamReports)
      .values(values)
      .onConflictDoUpdate({ target: [teamReports.applicationId, teamReports.agent], set: { ...changes, updatedAt: values.updatedAt } });
  }

  private async mine(applicationId: string, user: User) {
    if (!(await this.consent.current(user.id))) throw new ForbiddenException('consent-required');
    const application = await this.interview.getApplication(applicationId, user.id);
    if (!application || application.closedAt) throw new NotFoundException('No such application.');
    return application;
  }
}
