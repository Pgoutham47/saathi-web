import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq, isNull, max } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { applicationApprovals, applications, assistedApplications, auditEvents, fileRequests, groups, lendingFiles, profiles, repaymentRecords } from '../db/schema.js';
import type { FairnessDimension } from '../fairness/fairness.js';
import { fileFigures } from '../lending/figures.js';
import { inputsFrom } from '../readiness/inputs.js';
import { scoreReadiness, type ReadinessScore } from '../readiness/score.js';
import { snapshotData, sourceFromSnapshot } from '../readiness/snapshot.js';
import type { ReportApplication, Segment } from './reports.js';

/** A sent file with its score (from the approved file) and the protected attributes used only for the fairness checks. */
export interface ScoredFile {
  fileId: string;
  receivedAt: Date;
  decidedAt: Date | null;
  status: string;
  score: ReadinessScore;
  /** Worst outcome so far, and the latest checkpoint. */
  repayment: 'on_time' | 'late' | null;
  repaymentMonths: number | null;
  groups: Partial<Record<FairnessDimension | 'is_minority', string>>;
  segment: Segment;
}

const asText = (v: unknown) => (typeof v === 'string' && v !== '' ? v : typeof v === 'number' || typeof v === 'boolean' ? String(v) : undefined);

/**
 * Loads what the reports need in a few queries and puts it together in memory (fine at pilot scale: thousands of files).
 * Every sent file is scored from its approved snapshot, with only the repayments recorded before it was received.
 */
@Injectable()
export class ReportsRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async load(now = new Date()) {
    const [apps, approvals, files, requests, repayments, groupAccounts, helped, districts, lastSteps] = await Promise.all([
      this.db.select({ id: applications.id, userId: applications.userId, stage: applications.stage, createdAt: applications.createdAt, updatedAt: applications.updatedAt, closedAt: applications.closedAt }).from(applications),
      this.db.select({ id: applicationApprovals.id, applicationId: applicationApprovals.applicationId, snapshot: applicationApprovals.snapshot }).from(applicationApprovals),
      this.db.select().from(lendingFiles),
      this.db.select({ fileId: fileRequests.fileId, round: fileRequests.round, askedAt: fileRequests.askedAt, answeredAt: fileRequests.answeredAt }).from(fileRequests),
      this.db
        .select({ fileId: repaymentRecords.fileId, months: repaymentRecords.months, outcome: repaymentRecords.outcome, recordedAt: repaymentRecords.recordedAt, applicantId: lendingFiles.applicantId })
        .from(repaymentRecords)
        .innerJoin(lendingFiles, eq(lendingFiles.id, repaymentRecords.fileId)),
      this.db.select({ applicantId: groups.applicantId }).from(groups).where(isNull(groups.deletedAt)),
      this.db.select({ applicationId: assistedApplications.applicationId }).from(assistedApplications).where(eq(assistedApplications.actorKind, 'helper')),
      // Phase 8 (pilot): each applicant's district, and their last step in the history log (for drop-outs).
      this.db.select({ userId: profiles.userId, facts: profiles.facts }).from(profiles),
      this.db.select({ subjectId: auditEvents.subjectId, at: max(auditEvents.at) }).from(auditEvents).groupBy(auditEvents.subjectId),
    ]);

    const groupIds = new Set(groupAccounts.map((g) => g.applicantId));
    const helpedIds = new Set(helped.map((h) => h.applicationId));
    const segmentOf = (applicationId: string, userId: string): Segment => `${groupIds.has(userId) ? 'group' : 'person'}_${helpedIds.has(applicationId) ? 'helper' : 'self'}` as Segment;
    const approvalById = new Map(approvals.map((a) => [a.id, a]));
    const approvedApps = new Set(approvals.map((a) => a.applicationId));
    const requestsByFile = new Map<string, typeof requests>();
    for (const r of requests) requestsByFile.set(r.fileId, [...(requestsByFile.get(r.fileId) ?? []), r]);
    const repaymentsByFile = new Map<string, typeof repayments>();
    for (const r of repayments) repaymentsByFile.set(r.fileId, [...(repaymentsByFile.get(r.fileId) ?? []), r]);
    const appById = new Map(apps.map((a) => [a.id, a]));
    const districtOf = new Map(districts.map((d) => [d.userId, typeof d.facts.district === 'string' ? d.facts.district : null]));
    const fileDistrict = new Map(files.map((f) => [f.applicationId, f.district]));
    const lastStepOf = new Map(lastSteps.filter((l) => l.subjectId && l.at).map((l) => [l.subjectId!, l.at!]));

    const scored: ScoredFile[] = [];
    const fileByApp = new Map<string, ReportApplication['file']>();
    for (const file of files) {
      const data = snapshotData(approvalById.get(file.approvalId)?.snapshot);
      const earlier = repayments.filter((r) => r.applicantId === file.applicantId && r.fileId !== file.id && r.recordedAt < file.receivedAt);
      const score = scoreReadiness(inputsFrom(sourceFromSnapshot(data, { onTime: earlier.filter((r) => r.outcome === 'on_time').length, late: earlier.filter((r) => r.outcome === 'late').length })));
      const own = repaymentsByFile.get(file.id) ?? [];
      const figures = fileFigures(file, requestsByFile.get(file.id) ?? [], now);
      const userId = appById.get(file.applicationId)?.userId ?? file.applicantId;
      scored.push({
        fileId: file.id,
        receivedAt: file.receivedAt,
        decidedAt: file.decidedAt,
        status: file.status,
        score,
        repayment: own.length ? (own.some((r) => r.outcome === 'late') ? 'late' : 'on_time') : null,
        repaymentMonths: own.length ? Math.max(...own.map((r) => r.months)) : null,
        groups: {
          gender: asText(data.facts.gender),
          area: asText(data.facts.area),
          district: asText(data.facts.district ?? file.district),
          social_category: asText(data.facts.social_category),
          is_minority: asText(data.facts.is_minority),
          applicant: segmentOf(file.applicationId, userId),
        },
        segment: segmentOf(file.applicationId, userId),
      });
      fileByApp.set(file.applicationId, {
        id: file.id,
        organisationId: file.organisationId,
        path: file.path,
        schemeId: file.schemeId,
        roundDays: figures.roundDays,
        receivedAt: file.receivedAt,
        decidedAt: file.decidedAt,
        status: file.status,
        rounds: figures.rounds,
        daysToDecision: figures.daysToDecision,
        loans: data.loans,
      });
    }

    const reportApps: ReportApplication[] = apps.map((a) => ({
      id: a.id,
      createdAt: a.createdAt,
      stage: a.stage,
      approved: approvedApps.has(a.id),
      segment: segmentOf(a.id, a.userId),
      file: fileByApp.get(a.id) ?? null,
      district: districtOf.get(a.userId) ?? fileDistrict.get(a.id) ?? null,
      lastActiveAt: [a.updatedAt, lastStepOf.get(a.userId)].filter((d): d is Date => !!d).reduce((x, y) => (x > y ? x : y)),
      closed: !!a.closedAt,
    }));
    return { applications: reportApps, files: scored };
  }
}
