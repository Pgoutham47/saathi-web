import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import type { Database } from '../db/database.js';
import { agentAlerts, agentTasks, agentMessages, applications, lendingFiles, profiles, staffMemberships, type ApplicationChoice } from '../db/schema.js';
import { ApplicationAccess } from '../documents/applicant.js';
import { InterviewRepository } from '../interview/interview.repository.js';
import { interviewProgress } from '../interview/questions.js';
import { buildResults } from '../interview/results.js';
import { FileStatusService } from '../lending/file-status.service.js';
import { visibleApplicantIds } from '../federation/visibility.js';
import { SchemesService } from '../schemes/schemes.service.js';
import { istDate } from '../sms/quiet-hours.js';
import type { User } from '../users/user.js';
import { Clock } from './clock.js';
import { DAY_MS } from './settings.js';
import { ApplicationStateReader } from './state.js';

/** What the applicant and staff see of the agent's work. */
@Injectable()
export class AgentTasksService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly access: ApplicationAccess,
    private readonly lending: FileStatusService,
    private readonly state: ApplicationStateReader,
    private readonly schemes: SchemesService,
    private readonly interview: InterviewRepository,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  /** The applicant's to-do list: what their application is waiting for. */
  async todo(id: string, user: User) {
    const application = await this.access.mine(id, user);
    const rows = await this.db
      .select()
      .from(agentTasks)
      .where(and(eq(agentTasks.applicationId, application.id), eq(agentTasks.status, 'open')))
      .orderBy(agentTasks.openedAt);
    return {
      tasks: rows.map((t) => ({
        id: t.id,
        kind: t.kind,
        waitingOn: t.waitingOn,
        step: t.step,
        missing: t.detail.missing ?? [],
        schemeId: t.detail.schemeId ?? null,
        opens: t.detail.opens ?? null,
        openedAt: t.openedAt,
      })),
    };
  }

  /** After a rejection: why, in plain words (the web has the words for each reason code), and the next option that fits. */
  async nextOption(id: string, user: User) {
    const application = await this.access.mine(id, user);
    const file = await this.lending.fileFor(application.id);
    if (!file || file.status !== 'rejected') throw new ConflictException('not-rejected');
    const live = await this.schemes.liveSchemes();
    const nameOf = (schemeId: string | null) => (schemeId ? (live.find((s) => s.data.id === schemeId)?.data.name ?? null) : null);
    const suggestion = await this.state.nextOption(user.id, { path: file.path, schemeId: file.schemeId, reason: file.rejection?.reason ?? 'other' }, istDate(this.clock.now()));
    const scheme = suggestion?.schemeId ? live.find((s) => s.data.id === suggestion.schemeId) : undefined;
    const facts = await this.interview.getFacts(user.id);
    return {
      previousAmount: facts.loan_amount ?? null,
      rejected: {
        path: file.path,
        schemeId: file.schemeId,
        schemeName: nameOf(file.schemeId),
        by: file.organisation?.name ?? null,
        reason: file.rejection?.reason ?? 'other',
        note: file.rejection?.note ?? null,
        decidedAt: file.decidedAt,
      },
      suggestion: suggestion
        ? {
            path: suggestion.path,
            schemeId: suggestion.schemeId ?? null,
            status: suggestion.status ?? null,
            name: scheme?.data.name ?? null,
            benefit: scheme?.data.benefit ?? null,
          }
        : null,
    };
  }

  async startNextOption(id: string, user: User, amount?: number, newEvidence = false) {
    const { suggestion, rejected, previousAmount } = await this.nextOption(id, user);
    const revise = rejected.reason === 'income_too_low' || rejected.reason === 'existing_loans';
    if (newEvidence && (!revise || amount !== undefined)) throw new ConflictException('unexpected-evidence');
    if (revise && !newEvidence && (amount === undefined || typeof previousAmount !== 'number' || amount >= previousAmount)) throw new ConflictException('smaller-amount-required');
    if (!revise && amount !== undefined) throw new ConflictException('unexpected-amount');
    let choice: ApplicationChoice | null = null;
    if (suggestion?.path === 'bank_loan') choice = { path: 'bank_loan' };
    const [facts, live] = await Promise.all([this.interview.getFacts(user.id), this.schemes.liveSchemes()]);
    if (suggestion?.schemeId) {
      const result = buildResults(live, facts, []).schemes.find((s) => s.schemeId === suggestion.schemeId);
      if (!result || result.status === 'not_eligible') throw new ConflictException('scheme-not-eligible');
      choice = { path: 'scheme', schemeId: result.schemeId, schemeVersionId: result.versionId, status: result.status };
    }
    const application = await this.db.transaction(async (tx) => {
      const now = this.clock.now();
      const closed = await tx.update(applications).set({ closedAt: now, updatedAt: now })
        .where(and(eq(applications.id, id), eq(applications.userId, user.id), isNull(applications.closedAt))).returning({ skipped: applications.skippedFacts });
      if (!closed.length) throw new ConflictException('application-already-closed');
      if (amount !== undefined) {
        await tx.update(profiles).set({ facts: sql`${profiles.facts} || ${JSON.stringify({ loan_amount: amount })}::jsonb`, updatedAt: now }).where(eq(profiles.userId, user.id));
      }
      const revisedFacts = amount === undefined ? facts : { ...facts, loan_amount: amount };
      const skippedFacts = closed[0].skipped;
      const { next } = interviewProgress(revisedFacts, live.map((s) => s.data), skippedFacts);
      const stage = choice ? 'chosen' : next ? 'interview' : 'results';
      const [created] = await tx.insert(applications).values({ userId: user.id, stage, choice, skippedFacts }).returning();
      if (!choice && next) await tx.insert(agentMessages).values({ applicationId: created.id, role: 'agent', text: next.question[user.language] });
      return created;
    });
    await this.audit.record('application.started', { actorId: user.id, details: { applicationId: application.id, after: id } });
    if (choice) await this.audit.record('path.chosen', { actorId: user.id, details: { applicationId: application.id, path: choice.path, schemeId: choice.schemeId ?? null } });
    return { applicationId: application.id };
  }

  /**
   * Stuck files a person should look at. helper / federation / admin: alerts for helpers. lender / agency: notes on
   * their own organisation's files. Ids, the reason and how long it has waited; no personal details.
   */
  async alerts(user: User) {
    const now = this.clock.now();
    let rows: (typeof agentAlerts.$inferSelect)[];
    if (user.role === 'lender' || user.role === 'agency') {
      const [membership] = await this.db.select().from(staffMemberships).where(eq(staffMemberships.userId, user.id));
      if (!membership) return { alerts: [] };
      rows = (
        await this.db
          .select({ alert: agentAlerts })
          .from(agentAlerts)
          .innerJoin(lendingFiles, eq(lendingFiles.applicationId, agentAlerts.applicationId))
          .where(and(eq(agentAlerts.audience, user.role), isNull(agentAlerts.resolvedAt), eq(lendingFiles.organisationId, membership.organisationId)))
          .orderBy(agentAlerts.createdAt)
      ).map((r) => r.alert);
    } else {
      rows = await this.db
        .select()
        .from(agentAlerts)
        .where(and(eq(agentAlerts.audience, 'helper'), isNull(agentAlerts.resolvedAt)))
        .orderBy(desc(agentAlerts.createdAt));
      // Phase 6: a helper or federation sees only alerts for the people and groups linked to them (admins see all).
      const visible = await visibleApplicantIds(this.db, user);
      if (visible) {
        const owners = rows.length ? await this.db.select({ id: applications.id, userId: applications.userId }).from(applications).where(inArray(applications.id, rows.map((r) => r.applicationId))) : [];
        const ownerOf = new Map(owners.map((o) => [o.id, o.userId]));
        rows = rows.filter((r) => visible.has(ownerOf.get(r.applicationId) ?? ''));
      }
    }
    const taskIds = rows.map((r) => r.taskId);
    const tasks = taskIds.length ? await this.db.select().from(agentTasks).where(inArray(agentTasks.id, taskIds)) : [];
    const byId = new Map(tasks.map((t) => [t.id, t]));
    return {
      alerts: rows.map((a) => {
        const task = byId.get(a.taskId);
        return {
          id: a.id,
          applicationId: a.applicationId,
          fileId: task?.detail.fileId ?? null,
          reason: a.reason,
          waitingOn: a.waitingOn,
          missing: task?.detail.missing ?? [],
          since: task?.progressAt ?? a.createdAt,
          daysWaiting: task ? Math.floor((now.getTime() - task.progressAt.getTime()) / DAY_MS) : null,
          createdAt: a.createdAt,
        };
      }),
    };
  }
}
