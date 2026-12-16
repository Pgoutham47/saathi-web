import Anthropic from '@anthropic-ai/sdk';
import { ConflictException, ForbiddenException, Inject, Injectable, Logger, NotFoundException, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq } from 'drizzle-orm';
import { AuditService } from '../../audit/audit.service.js';
import { ConsentService } from '../../consent/consent.service.js';
import type { Database } from '../../db/database.js';
import { applications, teamReports, type TeamStatus } from '../../db/schema.js';
import { IncomeChanges } from '../../income/income-changes.js';
import { IncomeService } from '../../income/income.service.js';
import { InterviewRepository, type Application } from '../../interview/interview.repository.js';
import { UsersRepository } from '../../users/users.repository.js';
import type { User } from '../../users/user.js';
import type { TeamQuestion } from '../types.js';
import { escapeDigest, escapeNumbers, hasCostlyLoan, type EscapeInputs } from './numbers.js';
import { MAX_QUESTIONS, PlannerFailedError, type EscapePlan, type Planner } from './planner.js';

export const ESCAPE_PLANNER = Symbol('ESCAPE_PLANNER');
const AGENT = 'moneylender_escape' as const;

/** Questions the planner may ask on one application, answered or not. */
const MAX_ASKED = 6;
/** A run that started longer ago than this is taken to have died (the server restarted mid-run). */
const STALE_RUN_MS = 10 * 60_000;
/** Wait this long after a change before running, so several changes together make one run. */
const debounceMs = () => Number(process.env.TEAM_DEBOUNCE_MS ?? 15_000);

export type EscapeView = Awaited<ReturnType<EscapeService['view']>>;

/**
 * Agent 2, the moneylender escape: when the owner has costly loans, a plan for how the new, cheaper loan helps them get
 * out, with what it saves. Fixed code works out the numbers (numbers.ts); Claude only explains them, orders the steps,
 * flags risks and asks. It runs on its own when loans, the amount, the choice or the income summary change, and never
 * after the file is sent. It only advises, and it is not part of the bank's file.
 */
@Injectable()
export class EscapeService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EscapeService.name);
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private readonly running = new Set<string>();
  private unsubscribe?: () => void;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly income: IncomeService,
    private readonly interview: InterviewRepository,
    private readonly users: UsersRepository,
    private readonly consent: ConsentService,
    private readonly audit: AuditService,
    private readonly changes: IncomeChanges,
    @Inject(ESCAPE_PLANNER) private readonly planner: Planner | null,
  ) {}

  onModuleInit() {
    this.unsubscribe = this.changes.subscribe((applicationId) => this.schedule(applicationId));
  }

  onModuleDestroy() {
    this.unsubscribe?.();
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
  }

  /** The plan for an application, for the applicant or the helper acting for them. Starts a run if one is due. */
  async view(applicationId: string, user: User) {
    const application = await this.mine(applicationId, user);
    const [inputs, row, sent] = await Promise.all([this.inputs(application), this.row(applicationId), this.interview.isSent(applicationId)]);
    const numbers = escapeNumbers(inputs);
    const questions = row?.questions ?? [];
    // The owner hasn't said yes to AI: the fixed numbers still show, but no plan is written or shown.
    const aiOff = !!this.planner && !(await this.consent.aiAllowed(application.userId));
    let status: TeamStatus | 'none' = this.running.has(applicationId) ? 'running' : (row?.status ?? 'waiting');
    if (!hasCostlyLoan(numbers)) status = 'none';
    else if (!this.planner || aiOff) status = 'off';
    else if (sent) {
      // The file went: the last plan stays as it was.
      if (status === 'running' || status === 'waiting') status = row?.report ? 'done' : 'none';
    } else if (status === 'running' && row?.startedAt && Date.now() - row.startedAt.getTime() > STALE_RUN_MS) {
      status = 'waiting';
      await this.db.update(teamReports).set({ status: 'waiting', inputDigest: '', updatedAt: new Date() }).where(eq(teamReports.id, row.id));
      if (!this.timers.has(applicationId)) this.schedule(applicationId, 0);
    } else if (status !== 'running' && (!row || row.inputDigest !== escapeDigest(inputs, questions))) {
      // Loans, the amount, the choice or the income changed since the last plan (or there is none yet).
      status = 'waiting';
      if (!this.timers.has(applicationId)) this.schedule(applicationId, 0);
    }
    const none = status === 'none';
    return {
      agent: AGENT,
      status,
      /** Fixed code's numbers as they are now: the screen shows them even before the plan is written. */
      numbers: none ? null : numbers,
      /** The last plan, also while a new one is being written. */
      report: none || aiOff ? null : ((row?.report as EscapePlan | null) ?? null),
      questions: none || aiOff ? [] : questions,
      /** Off because the owner hasn't said yes to AI (not because the server has it off). */
      aiOff,
      error: status === 'failed' ? (row?.error ?? null) : null,
      finishedAt: row?.finishedAt ?? null,
    };
  }

  /** The owner (or helper) answers one of the planner's questions. It then plans again. */
  async answer(applicationId: string, user: User, questionId: string, answer: string) {
    await this.mine(applicationId, user);
    if (await this.interview.isSent(applicationId)) throw new ConflictException('file-not-editable');
    const row = await this.row(applicationId);
    const question = row?.questions.find((q) => q.id === questionId);
    if (!row || !question) throw new NotFoundException('No such question.');
    const text = answer.trim();
    const questions = row.questions.map((q) => (q.id === questionId ? { ...q, answer: text, answeredAt: new Date().toISOString() } : q));
    await this.db.update(teamReports).set({ questions, updatedAt: new Date() }).where(eq(teamReports.id, row.id));
    await this.audit.record('team.answered', { actorId: user.id, details: { applicationId, agent: AGENT, question: questionId } });
    this.schedule(applicationId, 0);
    return this.view(applicationId, user);
  }

  /** Run again now (after a failure, or for a fresh look). */
  async rerun(applicationId: string, user: User) {
    await this.mine(applicationId, user);
    if (await this.interview.isSent(applicationId)) throw new ConflictException('file-not-editable');
    const row = await this.row(applicationId);
    if (row) await this.db.update(teamReports).set({ inputDigest: '', updatedAt: new Date() }).where(eq(teamReports.id, row.id));
    this.schedule(applicationId, 0);
    return this.view(applicationId, user);
  }

  /** Plans after a short wait; a newer change restarts the wait. Cheap when nothing changed: the run checks first. */
  schedule(applicationId: string, delay = debounceMs()) {
    if (!this.planner) return;
    clearTimeout(this.timers.get(applicationId));
    const timer = setTimeout(() => {
      this.timers.delete(applicationId);
      this.runPlanner(applicationId).catch((error) => this.logger.error(`Moneylender escape run failed: ${error instanceof Error ? error.name : 'error'}`));
    }, delay);
    timer.unref?.();
    this.timers.set(applicationId, timer);
  }

  /**
   * One run. Safe to call at any time: it does nothing when nothing changed, when there is no costly loan, when the
   * file was sent, when consent was withdrawn, or while another run on the same application is going.
   */
  async runPlanner(applicationId: string): Promise<'ran' | 'skipped' | 'failed'> {
    // Claimed before anything is awaited, so two calls at once can't both run.
    if (!this.planner || this.running.has(applicationId)) return 'skipped';
    this.running.add(applicationId);
    let outcome: 'ran' | 'skipped' | 'failed' = 'skipped';
    try {
      outcome = await this.plan(applicationId, this.planner);
      return outcome;
    } finally {
      this.running.delete(applicationId);
      // Something changed while it was planning: plan again.
      if (outcome !== 'skipped') await this.recheck(applicationId).catch(() => undefined);
    }
  }

  private async recheck(applicationId: string) {
    const [application] = await this.db.select().from(applications).where(eq(applications.id, applicationId));
    const row = await this.row(applicationId);
    if (!application || row?.status !== 'done') return;
    if (escapeDigest(await this.inputs(application), row.questions) !== row.inputDigest) this.schedule(applicationId);
  }

  private async plan(applicationId: string, planner: Planner): Promise<'ran' | 'skipped' | 'failed'> {
    const [application] = await this.db.select().from(applications).where(eq(applications.id, applicationId));
    if (!application || application.closedAt) return 'skipped';
    if (await this.interview.isSent(applicationId)) return 'skipped';
    if (!(await this.consent.aiAllowed(application.userId))) return 'skipped';
    const user = await this.users.findById(application.userId);
    if (!user) return 'skipped';

    const [inputs, row] = await Promise.all([this.inputs(application), this.row(applicationId)]);
    const numbers = escapeNumbers(inputs);
    if (!hasCostlyLoan(numbers)) return 'skipped';
    const questions = row?.questions ?? [];
    const digest = escapeDigest(inputs, questions);
    if (row?.inputDigest === digest && row.status !== 'failed' && row.status !== 'waiting') return 'skipped';
    if (row?.status === 'running' && row.startedAt && Date.now() - row.startedAt.getTime() < STALE_RUN_MS) return 'skipped';

    try {
      await this.save(applicationId, { status: 'running', inputDigest: digest, startedAt: new Date(), error: null });
      const answers = questions.filter((q) => q.answer !== null).map((q) => ({ id: q.id, question: q.question.en, answer: q.answer! }));
      const result = await planner.run({
        language: user.language,
        numbers,
        loanPurpose: inputs.loanPurpose,
        path: inputs.path,
        schemeId: inputs.schemeId,
        weakestMonth: inputs.weakestMonth,
        answers,
      });

      // Answered questions stay; unanswered ones are replaced by the new run's.
      const kept = questions.filter((q) => q.answer !== null);
      const room = Math.max(0, Math.min(MAX_QUESTIONS, MAX_ASKED - kept.length));
      let next = questions.reduce((n, q) => Math.max(n, Number(q.id.slice(1)) || 0), 0);
      const asked: TeamQuestion[] = result.questions.slice(0, room).map((q) => ({ id: `a${++next}`, question: q.question, about: q.about, answer: null, answeredAt: null }));
      const report: EscapePlan = { ...result.plan, agent: AGENT, language: user.language, numbers };

      await this.save(applicationId, { status: 'done', report, questions: [...kept, ...asked], conversation: result.conversation, finishedAt: new Date() });
      await this.audit.record('team.ran', {
        subjectId: user.id,
        details: { applicationId, agent: AGENT, steps: report.steps.length, risks: report.risks.length, questions: asked.length },
      });
      return 'ran';
    } catch (error) {
      const code = error instanceof PlannerFailedError ? error.message : error instanceof Error ? error.name : 'error';
      await this.save(applicationId, { status: 'failed', error: code, finishedAt: new Date() });
      await this.audit.record('team.failed', { subjectId: user.id, details: { applicationId, agent: AGENT, error: code } });
      const detail = error instanceof Anthropic.APIError ? ` ${error.status ?? ''} ${error.message.slice(0, 300)}` : '';
      this.logger.warn(`Moneylender escape failed on an application: ${code}${detail}`);
      return 'failed';
    }
  }

  /** What the plan is worked out from: the owner's loans and answers, the choice, and the income summary. */
  private async inputs(application: Application): Promise<EscapeInputs> {
    const [loans, facts, summary] = await Promise.all([
      this.interview.listLoans(application.userId),
      this.interview.getFacts(application.userId),
      this.income.summaryFor(application.id, application.userId),
    ]);
    return {
      loans: loans.map((l) => ({ id: l.id, lenderType: l.lenderType, amount: l.amount, rateBasisPoints: l.rateBasisPoints, ratePeriod: l.ratePeriod })),
      loanAmount: typeof facts.loan_amount === 'number' ? facts.loan_amount : null,
      loanPurpose: typeof facts.loan_purpose === 'string' ? facts.loan_purpose : null,
      path: application.choice?.path ?? null,
      schemeId: application.choice?.schemeId ?? null,
      safeInstalment: summary.safeInstalment,
      weakestMonth: summary.weakestMonth,
    };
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

  private async mine(applicationId: string, user: User) {
    if (!(await this.consent.current(user.id))) throw new ForbiddenException('consent-required');
    const application = await this.interview.getApplication(applicationId, user.id);
    if (!application || application.closedAt) throw new NotFoundException('No such application.');
    return application;
  }
}
