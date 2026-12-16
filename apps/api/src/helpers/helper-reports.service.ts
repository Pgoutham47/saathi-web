import { BadRequestException, ForbiddenException, HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, count, desc, eq, gt, inArray, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { AuditService } from '../audit/audit.service.js';
import { requireRole } from '../auth/require-role.js';
import type { Database } from '../db/database.js';
import { helperLinks, helperProfiles, helperReports, users } from '../db/schema.js';
import type { User } from '../users/user.js';
import { REPORTS_PER_DAY, type ReportBody } from './helper-reports.rules.js';

const reporters = alias(users, 'reporters');
const reported = alias(users, 'reported');

/**
 * Saathi is free for owners: helpers are paid by Saathi, so a helper must never ask an owner for money. An owner can say
 * one did; an admin checks it and can pause that helper's links. The helper never learns who reported them, and a
 * report changes no link or application on its own.
 */
@Injectable()
export class HelperReportsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly audit: AuditService,
  ) {}

  // --- The owner's side ----------------------------------------------------------------------------------------------

  private requireOwner(user: User) {
    // A helper acting for the owner is themselves on these routes, so they are refused here too.
    if (user.role !== 'applicant' || user.actingBy) throw new ForbiddenException('Only the owner can report.');
  }

  /** Every helper who has been linked to me, removed ones included: one may have asked for money before I removed them. */
  async options(owner: User) {
    this.requireOwner(owner);
    const rows = await this.db
      .selectDistinctOn([helperLinks.helperId], { linkId: helperLinks.id, name: users.name, kind: helperProfiles.kind })
      .from(helperLinks)
      .innerJoin(users, eq(users.id, helperLinks.helperId))
      .leftJoin(helperProfiles, eq(helperProfiles.userId, helperLinks.helperId))
      .where(eq(helperLinks.applicantId, owner.id))
      .orderBy(helperLinks.helperId, desc(helperLinks.requestedAt));
    return { helpers: rows };
  }

  async report(owner: User, body: ReportBody) {
    this.requireOwner(owner);
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [{ n }] = await this.db
      .select({ n: count() })
      .from(helperReports)
      .where(and(eq(helperReports.reporterId, owner.id), gt(helperReports.createdAt, since)));
    if (n >= REPORTS_PER_DAY) throw new HttpException('too-many-reports', HttpStatus.TOO_MANY_REQUESTS);
    let helperId: string | null = null;
    if (body.linkId) {
      const [link] = await this.db
        .select({ helperId: helperLinks.helperId })
        .from(helperLinks)
        .where(and(eq(helperLinks.id, body.linkId), eq(helperLinks.applicantId, owner.id)));
      if (!link) throw new NotFoundException('No such helper.');
      helperId = link.helperId;
    }
    const [row] = await this.db.insert(helperReports).values({ reporterId: owner.id, helperId, amount: body.amount, note: body.note }).returning({ id: helperReports.id });
    // In the owner's own history only: the helper's history never shows a report.
    await this.audit.record('helper.reported', { actorId: owner.id, subjectId: owner.id, details: { reportId: row.id, named: !!helperId } });
    return { reported: true };
  }

  // --- The admin's side ----------------------------------------------------------------------------------------------

  /** Open reports first, then the newest checked ones. */
  async list(admin: User) {
    requireRole(admin, 'admin');
    const rows = await this.db
      .select({
        id: helperReports.id,
        status: helperReports.status,
        amount: helperReports.amount,
        note: helperReports.note,
        createdAt: helperReports.createdAt,
        checkedAt: helperReports.checkedAt,
        reporterName: reporters.name,
        reporterPhone: reporters.phone,
        helperId: helperReports.helperId,
        helperName: reported.name,
        helperPhone: reported.phone,
        helperKind: helperProfiles.kind,
      })
      .from(helperReports)
      .innerJoin(reporters, eq(reporters.id, helperReports.reporterId))
      .leftJoin(reported, eq(reported.id, helperReports.helperId))
      .leftJoin(helperProfiles, eq(helperProfiles.userId, helperReports.helperId))
      .orderBy(sql`${helperReports.status} = 'checked'`, desc(helperReports.createdAt))
      .limit(200);
    const helperIds = [...new Set(rows.flatMap((r) => (r.helperId ? [r.helperId] : [])))];
    const links: { helperId: string; status: string; n: number }[] = helperIds.length
      ? await this.db
          .select({ helperId: helperLinks.helperId, status: helperLinks.status, n: count() })
          .from(helperLinks)
          .where(and(inArray(helperLinks.helperId, helperIds), inArray(helperLinks.status, ['pending', 'active', 'paused'])))
          .groupBy(helperLinks.helperId, helperLinks.status)
      : [];
    const linkCount = (helperId: string | null, status: string) => links.find((l) => l.helperId === helperId && l.status === status)?.n ?? 0;
    return {
      reports: rows.map(({ helperId, helperName, helperPhone, helperKind, ...r }) => ({
        ...r,
        helper: helperId
          ? { id: helperId, name: helperName, phone: helperPhone, kind: helperKind, liveLinks: linkCount(helperId, 'active') + linkCount(helperId, 'pending'), pausedLinks: linkCount(helperId, 'paused') }
          : null,
      })),
    };
  }

  private async find(id: string) {
    const [row] = await this.db.select().from(helperReports).where(eq(helperReports.id, id));
    if (!row) throw new NotFoundException('No such report.');
    return row;
  }

  async check(admin: User, id: string) {
    requireRole(admin, 'admin');
    const report = await this.find(id);
    if (report.status !== 'checked') {
      await this.db.update(helperReports).set({ status: 'checked', checkedAt: new Date(), checkedBy: admin.id }).where(eq(helperReports.id, id));
      await this.audit.record('helper.report-checked', { actorId: admin.id, subjectId: report.reporterId, details: { reportId: id } });
    }
    return this.list(admin);
  }

  /** Stops the reported helper from acting for anyone, and from asking anyone new, until an admin resumes them. */
  async pause(admin: User, id: string) {
    requireRole(admin, 'admin');
    const helperId = await this.reportedHelper(id);
    const paused = await this.db
      .update(helperLinks)
      .set({ status: 'paused' })
      .where(and(eq(helperLinks.helperId, helperId), inArray(helperLinks.status, ['pending', 'active'])))
      .returning({ id: helperLinks.id });
    // Kept apart from the report: the helper's own history says they were paused, never by whom.
    await this.audit.record('helper.paused', { actorId: admin.id, subjectId: helperId, details: { links: paused.length } });
    return this.list(admin);
  }

  /** Each paused link comes back as it was: active if the owner had said yes, otherwise still waiting for their yes. */
  async resume(admin: User, id: string) {
    requireRole(admin, 'admin');
    const helperId = await this.reportedHelper(id);
    const resumed = await this.db
      .update(helperLinks)
      .set({ status: sql`case when ${helperLinks.consentedAt} is null then 'pending' else 'active' end` })
      .where(and(eq(helperLinks.helperId, helperId), eq(helperLinks.status, 'paused')))
      .returning({ id: helperLinks.id });
    await this.audit.record('helper.resumed', { actorId: admin.id, subjectId: helperId, details: { links: resumed.length } });
    return this.list(admin);
  }

  private async reportedHelper(id: string) {
    const report = await this.find(id);
    if (!report.helperId) throw new BadRequestException('no-helper-named');
    return report.helperId;
  }
}

/** Whether this helper is paused after a report: they can't ask anyone new until an admin resumes them. */
export async function helperPaused(db: Database, helperId: string) {
  const [row] = await db
    .select({ id: helperLinks.id })
    .from(helperLinks)
    .where(and(eq(helperLinks.helperId, helperId), eq(helperLinks.status, 'paused')))
    .limit(1);
  return !!row;
}
