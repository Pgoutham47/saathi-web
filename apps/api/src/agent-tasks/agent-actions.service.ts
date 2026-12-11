import { Injectable, Logger } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, isNull } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import type { Database } from '../db/database.js';
import { agentAlerts, agentTasks, applications, AGENT_TASK_STEPS, type AgentTaskDetail, type AgentTaskStep } from '../db/schema.js';
import type { Text } from '../profile/facts.js';
import { RecipientRefusedError, SmsService, type SmsOutcome } from '../sms/sms.service.js';
import { UnsafeSmsError } from '../sms/sms-safety.js';
import { AgentActionRefused, ALERT_AUDIENCES, isAllowedAction } from './actions.js';
import type { DesiredTask } from './planner.js';
import { agentSettings } from './settings.js';
import { isTemplateKey, renderSms, type SmsTemplateKey } from './templates.js';

export type AgentTask = typeof agentTasks.$inferSelect;

/** What the agent asks to do. `action` is checked against the allow-list at run time, whatever the caller's type says. */
export type AgentRequest =
  | { action: 'todo.open'; applicationId: string; task: DesiredTask; now: Date }
  | { action: 'todo.update'; taskId: string; detail: AgentTaskDetail; progressed: boolean; now: Date }
  | { action: 'todo.step'; taskId: string; from: AgentTaskStep; to: AgentTaskStep; now: Date }
  | { action: 'todo.close'; taskId: string; now: Date }
  | { action: 'sms.applicant'; applicationId: string; taskId: string; template: SmsTemplateKey; dedupeKey: string; scheme?: Text; now: Date; to?: string }
  | { action: 'alert.staff'; applicationId: string; taskId: string; audience: (typeof ALERT_AUDIENCES)[number]; now: Date };

/**
 * The agent's hands. Every effect of the agent goes through `perform`, which refuses anything not on the allow-list
 * (actions.ts) and checks each allowed action's limits. The agent has no other way to write or send anything.
 */
@Injectable()
export class AgentActionsService {
  private readonly logger = new Logger(AgentActionsService.name);

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly sms: SmsService,
    private readonly audit: AuditService,
  ) {}

  async perform(request: AgentRequest | { action: string; applicationId?: string }): Promise<unknown> {
    if (!isAllowedAction(request.action)) return this.refuse(request.action, 'not on the allow-list', request);
    const r = request as AgentRequest;
    try {
      switch (r.action) {
        case 'todo.open':
          return await this.open(r);
        case 'todo.update':
          return await this.update(r);
        case 'todo.step':
          return await this.step(r);
        case 'todo.close':
          return await this.close(r);
        case 'sms.applicant':
          return await this.text(r);
        case 'alert.staff':
          return await this.alert(r);
      }
    } catch (error) {
      if (error instanceof RecipientRefusedError) return this.refuse(r.action, 'recipient is not the applicant', r);
      if (error instanceof UnsafeSmsError) return this.refuse(r.action, `unsafe text: ${error.reason}`, r);
      throw error;
    }
  }

  private async refuse(action: string, why: string, request: object): Promise<never> {
    this.logger.warn(`Refused agent action ${action}: ${why}`);
    const applicationId = 'applicationId' in request && typeof request.applicationId === 'string' ? request.applicationId : undefined;
    const subjectId = applicationId ? await this.applicantOf(applicationId) : null;
    await this.audit.record('agent.refused', {
      subjectId,
      details: { action: String(action).slice(0, 60), why, applicationId: applicationId ?? null },
    });
    throw new AgentActionRefused(String(action), why);
  }

  private async open(r: Extract<AgentRequest, { action: 'todo.open' }>) {
    const [row] = await this.db
      .insert(agentTasks)
      .values({
        applicationId: r.applicationId,
        kind: r.task.kind,
        key: r.task.key,
        waitingOn: r.task.waitingOn,
        detail: r.task.detail,
        openedAt: r.now,
        progressAt: r.task.since && r.task.since < r.now ? r.task.since : r.now,
        stepAt: r.now,
      })
      .onConflictDoNothing()
      .returning();
    return row ?? null;
  }

  private async update(r: Extract<AgentRequest, { action: 'todo.update' }>) {
    const set = r.progressed ? { detail: r.detail, step: 'open' as const, progressAt: r.now, stepAt: r.now } : { detail: r.detail };
    const [row] = await this.db.update(agentTasks).set(set).where(and(eq(agentTasks.id, r.taskId), eq(agentTasks.status, 'open'))).returning();
    return row ?? null;
  }

  /** Moves a task one step on; only if it is still where the caller saw it, so two runs can't both do it. */
  private async step(r: Extract<AgentRequest, { action: 'todo.step' }>) {
    if (!AGENT_TASK_STEPS.includes(r.to) || AGENT_TASK_STEPS.indexOf(r.to) <= AGENT_TASK_STEPS.indexOf(r.from)) {
      throw new AgentActionRefused('todo.step', 'steps only go forward');
    }
    const [row] = await this.db
      .update(agentTasks)
      .set({ step: r.to, stepAt: r.now })
      .where(and(eq(agentTasks.id, r.taskId), eq(agentTasks.status, 'open'), eq(agentTasks.step, r.from)))
      .returning();
    return row ?? null;
  }

  private async close(r: Extract<AgentRequest, { action: 'todo.close' }>) {
    const [row] = await this.db
      .update(agentTasks)
      .set({ status: 'done', doneAt: r.now })
      .where(and(eq(agentTasks.id, r.taskId), eq(agentTasks.status, 'open')))
      .returning();
    await this.db.update(agentAlerts).set({ resolvedAt: r.now }).where(and(eq(agentAlerts.taskId, r.taskId), isNull(agentAlerts.resolvedAt)));
    return row ?? null;
  }

  private async text(r: Extract<AgentRequest, { action: 'sms.applicant' }>): Promise<SmsOutcome> {
    if (!isTemplateKey(r.template)) throw new AgentActionRefused('sms.applicant', 'unknown template');
    const settings = agentSettings();
    return this.sms.sendToApplicant(
      {
        applicationId: r.applicationId,
        taskId: r.taskId,
        dedupeKey: r.dedupeKey,
        template: r.template,
        text: (language) => renderSms(r.template, language, { scheme: r.scheme }),
        now: r.now,
      },
      settings,
      r.to,
    );
  }

  private async alert(r: Extract<AgentRequest, { action: 'alert.staff' }>) {
    if (!ALERT_AUDIENCES.includes(r.audience)) throw new AgentActionRefused('alert.staff', 'unknown audience');
    const [task] = await this.db.select().from(agentTasks).where(and(eq(agentTasks.id, r.taskId), eq(agentTasks.applicationId, r.applicationId)));
    if (!task) throw new AgentActionRefused('alert.staff', 'no such task');
    const [row] = await this.db
      .insert(agentAlerts)
      .values({ applicationId: r.applicationId, taskId: r.taskId, audience: r.audience, reason: task.kind, waitingOn: task.waitingOn, createdAt: r.now })
      .onConflictDoNothing()
      .returning();
    return row ?? null;
  }

  private async applicantOf(applicationId: string) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(applicationId)) return null;
    const [row] = await this.db.select({ userId: applications.userId }).from(applications).where(eq(applications.id, applicationId));
    return row?.userId ?? null;
  }
}
