import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { agentAlerts, agentTasks, applications, lendingFiles, type AgentTaskKind, type AgentTaskStep, type ApplicationStage, type LendingFileStatus } from '../db/schema.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Where one applicant's (person's or group's) latest application stands. Ids, codes and dates only. */
export interface ApplicationSummary {
  applicationId: string;
  stage: ApplicationStage;
  path: 'scheme' | 'bank_loan' | null;
  schemeId: string | null;
  /** The lender's or agency's status once sent; null before. */
  fileStatus: LendingFileStatus | null;
  /** Open items on the agent's to-do list. */
  waitingFor: { kind: AgentTaskKind; step: AgentTaskStep; daysWaiting: number }[];
  /** Unresolved "stuck" alerts the agent raised for a helper or federation. */
  alerts: { id: string; reason: AgentTaskKind; waitingOn: 'applicant' | 'lender' | 'agency'; daysWaiting: number }[];
  stuck: boolean;
  /** Days since the longest-waiting open item moved; 0 when nothing waits. */
  daysWaiting: number;
  updatedAt: Date;
}

const FINAL: LendingFileStatus[] = ['rejected', 'offer_declined', 'loan_given', 'subsidy_released'];

/** Stuck: the agent asked a person to step in, or followed up and still nothing moved. */
export function isStuck(summary: Pick<ApplicationSummary, 'alerts' | 'waitingFor' | 'fileStatus'>): boolean {
  if (summary.fileStatus && FINAL.includes(summary.fileStatus)) return false;
  return summary.alerts.length > 0 || summary.waitingFor.some((w) => w.step === 'followed_up' || w.step === 'escalated');
}

/** Stuck ones first, longest waiting first; then those with something open; then the rest, most recently changed first. */
export function stuckFirst<T extends { summary: Pick<ApplicationSummary, 'stuck' | 'daysWaiting' | 'waitingFor' | 'updatedAt'> | null }>(items: T[]): T[] {
  const rank = (s: T['summary']) => (!s ? 3 : s.stuck ? 0 : s.waitingFor.length ? 1 : 2);
  return [...items].sort(
    (a, b) =>
      rank(a.summary) - rank(b.summary) ||
      (b.summary?.daysWaiting ?? 0) - (a.summary?.daysWaiting ?? 0) ||
      (b.summary?.updatedAt.getTime() ?? 0) - (a.summary?.updatedAt.getTime() ?? 0),
  );
}

/** The latest application of each applicant (the open one, else the newest), summarised. */
export async function summariesFor(db: Database, applicantIds: string[], now = new Date()): Promise<Map<string, ApplicationSummary>> {
  const result = new Map<string, ApplicationSummary>();
  if (!applicantIds.length) return result;
  const apps = await db
    .select()
    .from(applications)
    .where(inArray(applications.userId, applicantIds))
    .orderBy(desc(applications.createdAt));
  const latest = new Map<string, (typeof apps)[number]>();
  for (const app of apps) {
    const seen = latest.get(app.userId);
    if (!seen || (seen.closedAt && !app.closedAt)) latest.set(app.userId, app);
  }
  const ids = [...latest.values()].map((a) => a.id);
  if (!ids.length) return result;
  const [files, tasks, alerts] = await Promise.all([
    db.select().from(lendingFiles).where(inArray(lendingFiles.applicationId, ids)),
    db
      .select()
      .from(agentTasks)
      .where(and(inArray(agentTasks.applicationId, ids), eq(agentTasks.status, 'open'))),
    db
      .select({ alert: agentAlerts, progressAt: agentTasks.progressAt })
      .from(agentAlerts)
      .innerJoin(agentTasks, eq(agentTasks.id, agentAlerts.taskId))
      .where(and(inArray(agentAlerts.applicationId, ids), eq(agentAlerts.audience, 'helper'), isNull(agentAlerts.resolvedAt))),
  ]);
  const days = (from: Date) => Math.max(0, Math.floor((now.getTime() - from.getTime()) / DAY_MS));
  for (const [applicantId, app] of latest) {
    const file = files.find((f) => f.applicationId === app.id);
    const waitingFor = tasks.filter((t) => t.applicationId === app.id).map((t) => ({ kind: t.kind, step: t.step, daysWaiting: days(t.progressAt) }));
    const open = alerts
      .filter((a) => a.alert.applicationId === app.id)
      .map((a) => ({ id: a.alert.id, reason: a.alert.reason, waitingOn: a.alert.waitingOn, daysWaiting: days(a.progressAt) }));
    const summary: ApplicationSummary = {
      applicationId: app.id,
      stage: app.stage,
      path: app.choice?.path ?? null,
      schemeId: app.choice?.schemeId ?? null,
      fileStatus: file?.status ?? null,
      waitingFor,
      alerts: open,
      stuck: false,
      daysWaiting: Math.max(0, ...waitingFor.map((w) => w.daysWaiting), ...open.map((a) => a.daysWaiting)),
      updatedAt: file && file.updatedAt > app.updatedAt ? file.updatedAt : app.updatedAt,
    };
    summary.stuck = isStuck(summary);
    result.set(applicantId, summary);
  }
  return result;
}
