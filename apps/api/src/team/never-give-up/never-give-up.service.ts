import Anthropic from '@anthropic-ai/sdk';
import { ConflictException, ForbiddenException, Inject, Injectable, Logger, NotFoundException, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, isNotNull } from 'drizzle-orm';
import { suggestNextOption } from '../../agent-tasks/next-option.js';
import { AuditService } from '../../audit/audit.service.js';
import { ConsentService } from '../../consent/consent.service.js';
import type { Database } from '../../db/database.js';
import { applicationApprovals, applications, teamReports, type FileEventType, type TeamStatus } from '../../db/schema.js';
import { InterviewRepository } from '../../interview/interview.repository.js';
import { buildResults } from '../../interview/results.js';
import { FileEventsBus } from '../../lending/file-events.bus.js';
import { FileStatusService, type FileSummary, type RequestSummary } from '../../lending/file-status.service.js';
import { SchemesService } from '../../schemes/schemes.service.js';
import { istDate } from '../../sms/quiet-hours.js';
import { UsersRepository } from '../../users/users.repository.js';
import type { User } from '../../users/user.js';
import type { TeamQuestion } from '../types.js';
import { CoachFailedError, MAX_QUESTIONS, type Coach } from './coach.js';
import { buildSituation, caseOf, requestIds, situationDigest, type NeverGiveUpReport, type NextOption, type SentSnapshot } from './situation.js';

export const NEVER_GIVE_UP = Symbol('NEVER_GIVE_UP');

const AGENT = 'never_give_up' as const;
/** Questions asked on one application, answered or not, so asking can't go on for ever. */
const MAX_ASKED = 6;
/** A run that started longer ago than this is taken to have died (the server restarted mid-run). */
const STALE_RUN_MS = 10 * 60_000;
/** File steps that may change what the owner needs to hear. A run is skipped when the situation didn't change. */
const TRIGGERS: ReadonlySet<FileEventType> = new Set(['request.asked', 'request.answered', 'decision.rejected']);

/** Wait this long after a file step before running, so several requests asked together make one run. */
const debounceMs = () => Number(process.env.NEVER_GIVE_UP_DEBOUNCE_MS ?? process.env.TEAM_DEBOUNCE_MS ?? 15_000);

export type NeverGiveUpView = Awaited<ReturnType<NeverGiveUpService['view']>>;

/**
 * Agent 4 of the team: "never give up". After a bank or office sends a file back or says no, it explains in plain
 * words what was asked or why, what can be fixed, and the next option Saathi's rules engine found. It runs on its own
 * on file steps. It only advises: it never replies to the officer, sends, or changes the file, an answer or eligibility.
 */
@Injectable()
export class NeverGiveUpService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NeverGiveUpService.name);
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private readonly running = new Set<string>();
  private unsubscribe?: () => void;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    // Read only: fileFor, requests, timelineFor. Never write or publish (safety.spec.ts checks).
    private readonly lending: FileStatusService,
    private readonly bus: FileEventsBus,
    private readonly schemes: SchemesService,
    private readonly interview: InterviewRepository,
    private readonly users: UsersRepository,
    private readonly consent: ConsentService,
    private readonly audit: AuditService,
    @Inject(NEVER_GIVE_UP) private readonly coach: Coach | null,
  ) {}

  onModuleInit() {
    this.unsubscribe = this.bus.subscribe((event) => {
      if (TRIGGERS.has(event.type)) this.schedule(event.applicationId);
    });
  }

  onModuleDestroy() {
    this.unsubscribe?.();
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
  }

  /** The agent's advice on a sent file, for the owner or the helper acting for them. Starts a run if one is due. */
  async view(applicationId: string, user: User) {
    await this.mine(applicationId, user);
    const file = await this.lending.fileFor(applicationId);
    const kase = caseOf(file?.status);
    const empty = { agent: AGENT, case: kase, status: 'none' as TeamStatus | 'none', report: null as NeverGiveUpReport | null, questions: [] as TeamQuestion[], error: null as string | null, finishedAt: null as Date | null, aiOff: false };
    if (!file || !kase) return empty;
    if (!this.coach) return { ...empty, status: 'off' as const };
    // The owner hasn't said yes to AI: nothing is sent, and the screen says how to turn it on.
    if (!(await this.consent.aiAllowed(file.applicantId))) return { ...empty, status: 'off' as const, aiOff: true };

    const [requests, row, owner] = await Promise.all([this.lending.requests(file.fileId), this.row(applicationId), this.users.findById(file.applicantId)]);
    const questions = row?.questions ?? [];
    const digest = this.digest(file, requests, owner?.language ?? 'en', questions);
    let status: TeamStatus = this.running.has(applicationId) ? 'running' : (row?.status ?? 'waiting');
    if (status === 'running' && !this.running.has(applicationId) && row?.startedAt && Date.now() - row.startedAt.getTime() > STALE_RUN_MS) {
      // A run that never finished (the server restarted): start again.
      status = 'waiting';
      await this.db.update(teamReports).set({ status: 'waiting', inputDigest: '', updatedAt: new Date() }).where(eq(teamReports.id, row.id));
      if (!this.timers.has(applicationId)) this.schedule(applicationId, 0);
    } else if (status !== 'running' && (!row || row.inputDigest !== digest)) {
      // The situation changed since the last advice (or there is none yet): a run is due.
      status = 'waiting';
      if (!this.timers.has(applicationId)) this.schedule(applicationId, 0);
    }

    // Advice about another case (sent back, now rejected) is not shown; per-request help only for requests still open.
    const stored = row?.report?.agent === AGENT ? (row.report as NeverGiveUpReport) : null;
    const open = new Set(requests.filter((r) => r.status === 'open').map((r) => r.id));
    const report = stored && stored.case === kase ? { ...stored, requests: stored.requests.filter((r) => open.has(r.requestId)) } : null;
    return { ...empty, status, report, questions, error: status === 'failed' ? (row?.error ?? null) : null, finishedAt: report ? (row?.finishedAt ?? null) : null };
  }

  /** The owner (or helper) answers one of the agent's questions. The agent then looks again. Nothing else changes. */
  async answer(applicationId: string, user: User, questionId: string, answer: string) {
    await this.mine(applicationId, user);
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

  /** Run again now (after a failure, or for a fresh look). Only while the file is sent back or rejected. */
  async rerun(applicationId: string, user: User) {
    await this.mine(applicationId, user);
    if (!caseOf((await this.lending.fileFor(applicationId))?.status)) throw new ConflictException('nothing-to-advise');
    const row = await this.row(applicationId);
    if (row) await this.db.update(teamReports).set({ inputDigest: '', updatedAt: new Date() }).where(eq(teamReports.id, row.id));
    this.schedule(applicationId, 0);
    return this.view(applicationId, user);
  }

  /** Runs the agent after a short wait; a newer step restarts the wait. */
  schedule(applicationId: string, delay = debounceMs()) {
    if (!this.coach) return;
    clearTimeout(this.timers.get(applicationId));
    const timer = setTimeout(() => {
      this.timers.delete(applicationId);
      this.run(applicationId).catch((error) => this.logger.error(`Never give up run failed: ${error instanceof Error ? error.name : 'error'}`));
    }, delay);
    timer.unref?.();
    this.timers.set(applicationId, timer);
  }

  /**
   * One run. Safe at any time: it does nothing when the file is not sent back or rejected, when nothing changed, when
   * consent was withdrawn, or while another run on the same application is going.
   */
  async run(applicationId: string): Promise<'ran' | 'skipped' | 'failed'> {
    // Claimed before anything is awaited, so two calls at once can't both run.
    if (!this.coach || this.running.has(applicationId)) return 'skipped';
    this.running.add(applicationId);
    let outcome: 'ran' | 'skipped' | 'failed' = 'skipped';
    try {
      outcome = await this.advise(applicationId, this.coach);
      return outcome;
    } finally {
      this.running.delete(applicationId);
      // The situation changed while it was running (a new request, a decision): look again.
      if (outcome !== 'skipped') {
        const [file, latest] = await Promise.all([this.lending.fileFor(applicationId), this.row(applicationId)]);
        if (latest?.status === 'done' && file && caseOf(file.status)) {
          const [requests, owner] = await Promise.all([this.lending.requests(file.fileId), this.users.findById(file.applicantId)]);
          if (this.digest(file, requests, owner?.language ?? 'en', latest.questions) !== latest.inputDigest) this.schedule(applicationId);
        }
      }
    }
  }

  private async advise(applicationId: string, coach: Coach): Promise<'ran' | 'skipped' | 'failed'> {
    const [application] = await this.db.select().from(applications).where(eq(applications.id, applicationId));
    if (!application || application.closedAt) return 'skipped';
    if (!(await this.consent.aiAllowed(application.userId))) return 'skipped';
    const user = await this.users.findById(application.userId);
    const file = await this.lending.fileFor(applicationId);
    if (!user || !file || !caseOf(file.status)) return 'skipped';

    const [requests, row] = await Promise.all([this.lending.requests(file.fileId), this.row(applicationId)]);
    const questions = row?.questions ?? [];
    const digest = this.digest(file, requests, user.language, questions);
    if (row?.inputDigest === digest && row.status !== 'failed' && row.status !== 'waiting') return 'skipped';
    if (row?.status === 'running' && row.startedAt && Date.now() - row.startedAt.getTime() < STALE_RUN_MS) return 'skipped';

    try {
      await this.save(applicationId, { status: 'running', inputDigest: digest, startedAt: new Date(), error: null });
      const [timeline, snapshot, live] = await Promise.all([this.lending.timelineFor(applicationId), this.sentSnapshot(applicationId), this.schemes.liveSchemes()]);
      const nextOption = file.status === 'rejected' ? await this.nextOption(user.id, file, live) : null;
      const scheme = file.schemeId ? live.find((s) => s.data.id === file.schemeId) : undefined;
      const situation = buildSituation({ language: user.language, file, schemeName: scheme?.data.name.en ?? null, requests, timeline, snapshot, nextOption, questions });
      // The advice may name only the scheme applied for and the rules engine's next option.
      const allowed = new Set([file.schemeId, nextOption?.schemeId].filter(Boolean));
      const otherSchemes = live.filter((s) => !allowed.has(s.data.id)).flatMap((s) => [s.data.id, s.data.name.en]);
      const result = await coach.run(situation, otherSchemes);

      const ids = requestIds(requests);
      const kept = questions.filter((q) => q.answer !== null);
      const room = Math.max(0, Math.min(MAX_QUESTIONS, MAX_ASKED - kept.length));
      let n = questions.reduce((m, q) => Math.max(m, Number(q.id.slice(1)) || 0), 0);
      const asked: TeamQuestion[] = result.questions.slice(0, room).map((q) => ({ id: `a${++n}`, question: q.question, about: q.about, answer: null, answeredAt: null }));
      const report: NeverGiveUpReport = {
        agent: AGENT,
        language: user.language,
        case: situation.case,
        headline: result.advice.headline,
        requests: situation.case === 'sent_back' ? result.advice.requests.filter((r) => ids.has(r.requestId)).map((r) => ({ ...r, requestId: ids.get(r.requestId)! })) : [],
        reason: situation.case === 'rejected' ? result.advice.reason : null,
        fixes: situation.case === 'rejected' ? result.advice.fixes : [],
        // The next option is the rules engine's, never the AI's; the AI only adds words about it.
        nextOption: nextOption ? { ...nextOption, words: result.advice.nextStep } : null,
        nextStep: situation.case === 'rejected' && !nextOption ? result.advice.nextStep : null,
      };

      await this.save(applicationId, { status: 'done', report, questions: [...kept, ...asked], conversation: result.conversation, finishedAt: new Date() });
      await this.audit.record('team.ran', { subjectId: user.id, details: { applicationId, agent: AGENT, case: report.case, requests: report.requests.length, fixes: report.fixes.length, questions: asked.length } });
      return 'ran';
    } catch (error) {
      const code = error instanceof CoachFailedError ? error.message : error instanceof Error ? error.name : 'error';
      await this.save(applicationId, { status: 'failed', error: code, finishedAt: new Date() });
      await this.audit.record('team.failed', { subjectId: user.id, details: { applicationId, agent: AGENT, error: code } });
      const detail = error instanceof Anthropic.APIError ? ` ${error.status ?? ''} ${error.message.slice(0, 300)}` : '';
      this.logger.warn(`Never give up failed on an application: ${code}${detail}`);
      return 'failed';
    }
  }

  private digest(file: FileSummary, requests: RequestSummary[], language: User['language'], questions: TeamQuestion[]) {
    return situationDigest({ status: file.status, requests, rejection: file.rejection, language, questions });
  }

  /** The rules engine's next option, exactly as the owner's "what next" page gets it: re-run on the answers now, minus what was rejected. */
  private async nextOption(userId: string, file: FileSummary, live: Awaited<ReturnType<SchemesService['liveSchemes']>>): Promise<NextOption | null> {
    const [facts, loans] = await Promise.all([this.interview.getFacts(userId), this.interview.listLoans(userId)]);
    const s = suggestNextOption(buildResults(live, facts, loans, istDate(new Date())), { path: file.path, schemeId: file.schemeId, reason: file.rejection?.reason ?? 'other' });
    if (!s) return null;
    const scheme = s.schemeId ? live.find((x) => x.data.id === s.schemeId) : undefined;
    return { path: s.path, schemeId: s.schemeId ?? null, status: s.status ?? null, name: scheme?.data.name ?? null, benefit: scheme?.data.benefit ?? null };
  }

  /** What the owner approved and sent (read only). */
  private async sentSnapshot(applicationId: string): Promise<SentSnapshot | null> {
    const [row] = await this.db
      .select({ snapshot: applicationApprovals.snapshot })
      .from(applicationApprovals)
      .where(and(eq(applicationApprovals.applicationId, applicationId), isNotNull(applicationApprovals.sentAt)))
      .orderBy(desc(applicationApprovals.sentAt))
      .limit(1);
    return (row?.snapshot as SentSnapshot | undefined) ?? null;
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
