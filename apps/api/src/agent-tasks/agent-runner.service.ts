import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { Cron } from '@nestjs/schedule';
import { and, eq, isNotNull, isNull, ne, or } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import { ConsentService } from '../consent/consent.service.js';
import type { Database } from '../db/database.js';
import { agentTasks, applications } from '../db/schema.js';
import type { Application } from '../interview/interview.repository.js';
import { SchemesService } from '../schemes/schemes.service.js';
import type { SmsOutcome } from '../sms/sms.service.js';
import { UsersRepository } from '../users/users.repository.js';
import { AgentActionsService, type AgentTask } from './agent-actions.service.js';
import { Clock } from './clock.js';
import { nextMove, STEP_AFTER } from './ladder.js';
import { ONE_SHOT, plan, progressed, type DesiredTask } from './planner.js';
import { agentSettings } from './settings.js';
import { ApplicationStateReader } from './state.js';
import type { SmsTemplateKey } from './templates.js';

export interface RunReport {
  applications: number;
  opened: number;
  closed: number;
  texts: number;
  deferred: number;
  alerts: number;
  errors: number;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The agent working on its own: every 15 minutes it looks at each open application, keeps its to-do list in step
 * with where the application stands, and takes the next step on each open item (remind, follow up, alert a helper).
 * Safe to run twice at once or again straight after: every step is claimed in the database before it is taken.
 */
@Injectable()
export class AgentRunner {
  private readonly logger = new Logger(AgentRunner.name);
  private running = false;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly clock: Clock,
    private readonly state: ApplicationStateReader,
    private readonly actions: AgentActionsService,
    private readonly users: UsersRepository,
    private readonly consent: ConsentService,
    private readonly schemes: SchemesService,
    private readonly audit: AuditService,
  ) {}

  @Cron('0 */15 * * * *', { name: 'agent-tasks', waitForCompletion: true })
  async scheduled() {
    if (!agentSettings().jobsEnabled) return;
    if (this.running) return;
    this.running = true;
    try {
      const report = await this.runOnce();
      if (report.texts || report.alerts || report.errors) this.logger.log(`Agent run: ${JSON.stringify(report)}`);
    } finally {
      this.running = false;
    }
  }

  /** An admin's "run now": refused while a run is going (scheduled or manual), so two runs never overlap. */
  async runNow(): Promise<RunReport> {
    if (this.running) throw new ConflictException('agent-already-running');
    this.running = true;
    try {
      return await this.runOnce();
    } finally {
      this.running = false;
    }
  }

  /** One pass over every open application. `now` comes from the clock (tests move it). */
  async runOnce(now = this.clock.now()): Promise<RunReport> {
    const report: RunReport = { applications: 0, opened: 0, closed: 0, texts: 0, deferred: 0, alerts: 0, errors: 0 };
    await this.closeOrphans(now, report);
    const open = await this.db
      .select()
      .from(applications)
      .where(and(isNull(applications.closedAt), eq(applications.stage, 'chosen')));
    for (const application of open) {
      try {
        await this.runFor(application, now, report);
      } catch (error) {
        report.errors++;
        this.logger.warn(`Agent run failed for one application: ${error instanceof Error ? error.message : 'unknown error'}`);
      }
    }
    return report;
  }

  /** Tasks of applications that were closed, or went back before a choice: nothing to chase any more. */
  private async closeOrphans(now: Date, report: RunReport) {
    const rows = await this.db
      .select({ id: agentTasks.id })
      .from(agentTasks)
      .innerJoin(applications, eq(applications.id, agentTasks.applicationId))
      .where(and(eq(agentTasks.status, 'open'), or(isNotNull(applications.closedAt), ne(applications.stage, 'chosen'))));
    for (const { id } of rows) if (await this.actions.perform({ action: 'todo.close', taskId: id, now })) report.closed++;
  }

  private async runFor(application: Application, now: Date, report: RunReport) {
    if (!application.choice) return;
    const user = await this.users.findById(application.userId);
    // Without the applicant's current agreement the agent does nothing with their application.
    if (!user || user.role !== 'applicant' || !(await this.consent.current(user.id))) return;
    report.applications++;

    const snapshot = await this.state.snapshot(application as Application & { choice: NonNullable<Application['choice']> }, user, now);
    const desired = plan(snapshot);
    const tasks = await this.sync(application.id, desired, now, report);
    for (const task of tasks) await this.work(task, now, report, user.id);
  }

  /** Opens what is now needed, updates what changed, closes what is no longer needed. Returns the open tasks. */
  private async sync(applicationId: string, desired: DesiredTask[], now: Date, report: RunReport): Promise<AgentTask[]> {
    const all = await this.db.select().from(agentTasks).where(eq(agentTasks.applicationId, applicationId));
    const open = new Map(all.filter((t) => t.status === 'open').map((t) => [t.key, t]));
    const everKeys = new Set(all.map((t) => t.key));
    const result: AgentTask[] = [];
    const wanted = new Set<string>();

    for (const want of desired) {
      wanted.add(want.key);
      const existing = open.get(want.key);
      if (existing) {
        const moved = progressed(want.kind, existing.detail, want.detail) || (!!want.since && want.since > existing.progressAt);
        if (moved || !same(existing.detail, want.detail)) {
          const updated = (await this.actions.perform({ action: 'todo.update', taskId: existing.id, detail: want.detail, progressed: moved, now })) as AgentTask | null;
          if (updated) result.push(updated);
        } else {
          result.push(existing);
        }
        continue;
      }
      // One-off items are never opened twice; a window that is already open when first seen needs no "it opened" text.
      if (ONE_SHOT.has(want.kind) && everKeys.has(want.key)) continue;
      if (want.kind === 'scheme_window' && want.detail.windowOpen) continue;
      const created = (await this.actions.perform({ action: 'todo.open', applicationId, task: want, now })) as AgentTask | null;
      if (created) {
        report.opened++;
        result.push(created);
      }
    }
    for (const [key, task] of open) {
      if (wanted.has(key)) continue;
      // A window task that was told about stays done; one whose window passed unannounced just closes.
      if (await this.actions.perform({ action: 'todo.close', taskId: task.id, now })) report.closed++;
    }
    return result;
  }

  private async work(task: AgentTask, now: Date, report: RunReport, applicantId: string) {
    const move = nextMove(task, now, agentSettings());
    if (move === 'none') return;
    const to = STEP_AFTER[move];

    if (move === 'remind' || move === 'follow_up' || move === 'notify') {
      const template = `${task.kind}.${move}` as SmsTemplateKey;
      const scheme = task.detail.schemeId ? (await this.schemes.liveSchemes()).find((s) => s.data.id === task.detail.schemeId)?.data.name : undefined;
      const outcome = (await this.actions.perform({
        action: 'sms.applicant',
        applicationId: task.applicationId,
        taskId: task.id,
        template,
        // A new reminder after progress gets a new key; the same reminder never goes twice.
        dedupeKey: `task:${task.id}:${to}:${task.progressAt.getTime()}`,
        scheme,
        now,
      })) as SmsOutcome;
      if (outcome.status === 'deferred') {
        report.deferred++;
        return;
      }
      // A failed send is tried again on a later run (failures count towards the daily limit).
      if (outcome.status === 'failed') return;
      if (outcome.status === 'sent') report.texts++;
      const stepped = await this.actions.perform({ action: 'todo.step', taskId: task.id, from: task.step, to, now });
      if (!stepped) return;
      await this.audit.record(move === 'notify' ? 'agent.notified' : move === 'remind' ? 'agent.reminded' : 'agent.followed-up', {
        subjectId: applicantId,
        details: { applicationId: task.applicationId, task: task.kind, sms: outcome.status === 'skipped' ? outcome.why : outcome.status },
      });
      if (task.kind === 'scheme_window') await this.actions.perform({ action: 'todo.close', taskId: task.id, now });
      return;
    }

    // Officers are never texted: the follow-up is a note on their desk; the escalation goes to a helper.
    const audience = move === 'follow_up_officer' ? (task.waitingOn === 'agency' ? 'agency' : 'lender') : 'helper';
    const stepped = await this.actions.perform({ action: 'todo.step', taskId: task.id, from: task.step, to, now });
    if (!stepped) return;
    const alert = await this.actions.perform({ action: 'alert.staff', applicationId: task.applicationId, taskId: task.id, audience, now });
    if (!alert) return; // already alerted for this task
    report.alerts++;
    await this.audit.record('agent.alerted', { subjectId: applicantId, details: { applicationId: task.applicationId, task: task.kind, audience } });
  }

  /** For the applicant's to-do list. */
  openTasks(applicationId: string) {
    return this.db
      .select()
      .from(agentTasks)
      .where(and(eq(agentTasks.applicationId, applicationId), eq(agentTasks.status, 'open')))
      .orderBy(agentTasks.openedAt);
  }
}
