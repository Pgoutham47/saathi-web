import { Controller, Get, Header, NotFoundException, Query, StreamableFile } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { organisations } from '../db/schema.js';
import { KARNATAKA_DISTRICTS } from '../profile/facts.js';
import { CurrentUser, Public } from '@nestjs/authentication';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { requireRole } from '../auth/require-role.js';
import type { User } from '../users/user.js';
import { lastFullMonth, ReportsService } from './reports.service.js';

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const periodSchema = z.union([month, z.literal('all')]).optional();
const DISTRICTS = KARNATAKA_DISTRICTS.map((d) => d.value as string);
const pilotSchema = z.object({
  district: z.string().refine((d) => DISTRICTS.includes(d), 'unknown district').optional(),
  organisation: z.string().regex(/^[a-z0-9-]{2,40}$/).optional(),
  month: z.union([month, z.literal('all')]).optional(),
});
type PilotQuery = z.infer<typeof pilotSchema>;

/** Reports for admins, and the public summary for /score. */
@Controller()
export class ReportsController {
  constructor(
    private readonly reports: ReportsService,
    private readonly audit: AuditService,
    @InjectDrizzle() private readonly db: Database,
  ) {}

  /** The score's method, weights, calibration status and last month's fairness figures. No sign-in. */
  @Public()
  @Get('score/method')
  method() {
    return this.reports.publicSummary();
  }

  /** Files started and finished, where people stop, saving per file, rounds and days per file. `month`: YYYY-MM or "all". */
  @Get('reports/overview')
  async overview(@CurrentUser() user: User, @Query('month', { schema: periodSchema }) period?: string) {
    requireRole(user, 'admin');
    await this.audit.record('report.viewed', { actorId: user.id, subjectId: null, details: { report: 'overview', month: period ?? 'all' } });
    return this.reports.overview(!period || period === 'all' ? null : period);
  }

  /**
   * Phase 8: the pilot numbers for one district and one partner lender (organisation code): files started and completed,
   * where people drop out, and rounds and days per file. Counts, dates and ids only.
   */
  @Get('reports/pilot')
  async pilot(@CurrentUser() user: User, @Query({ schema: pilotSchema }) q: PilotQuery) {
    requireRole(user, 'admin');
    const scope = await this.pilotScope(q);
    await this.audit.record('report.viewed', { actorId: user.id, subjectId: null, details: { report: 'pilot', month: q.month ?? 'all', district: q.district ?? null, organisation: q.organisation ?? null } });
    return { ...(await this.reports.pilot(scope.scope, period(q.month))), organisation: scope.organisation };
  }

  /** The same, as CSV for the partner: `kind` files (one row per file) or summary. */
  @Get('reports/pilot/files.csv')
  @Header('Cache-Control', 'no-store')
  async pilotFilesCsv(@CurrentUser() user: User, @Query({ schema: pilotSchema }) q: PilotQuery) {
    return this.csv(user, q, 'files');
  }

  @Get('reports/pilot/summary.csv')
  @Header('Cache-Control', 'no-store')
  async pilotSummaryCsv(@CurrentUser() user: User, @Query({ schema: pilotSchema }) q: PilotQuery) {
    return this.csv(user, q, 'summary');
  }

  private async csv(user: User, q: PilotQuery, kind: 'files' | 'summary') {
    requireRole(user, 'admin');
    const { scope, organisation } = await this.pilotScope(q);
    await this.audit.record('report.exported', { actorId: user.id, subjectId: null, details: { report: `pilot-${kind}`, month: q.month ?? 'all', district: q.district ?? null, organisation: q.organisation ?? null } });
    const body = await this.reports.pilotCsv(kind, scope, period(q.month), { district: q.district ?? 'all', organisation: organisation?.name ?? 'all' });
    const name = ['saathi-pilot', kind, q.district ?? 'all', q.organisation ?? 'all', q.month ?? 'all'].join('-');
    return new StreamableFile(Buffer.from(body, 'utf8'), { type: 'text/csv; charset=utf-8', disposition: `attachment; filename="${name}.csv"` });
  }

  private async pilotScope(q: PilotQuery) {
    let organisation: { id: string; code: string; name: string } | null = null;
    if (q.organisation) {
      const [org] = await this.db.select({ id: organisations.id, code: organisations.code, name: organisations.name }).from(organisations).where(eq(organisations.code, q.organisation));
      if (!org) throw new NotFoundException('No such organisation.');
      organisation = org;
    }
    return { scope: { district: q.district ?? null, organisationId: organisation?.id ?? null }, organisation };
  }

  /** The monthly fairness report (default: last full month) and the proxy check. */
  @Get('reports/fairness')
  async fairness(@CurrentUser() user: User, @Query('month', { schema: month.optional() }) m?: string) {
    requireRole(user, 'admin');
    const which = m ?? lastFullMonth();
    await this.audit.record('report.viewed', { actorId: user.id, subjectId: null, details: { report: 'fairness', month: which } });
    return this.reports.fairness(which);
  }

  @Get('reports/calibration')
  async calibration(@CurrentUser() user: User) {
    requireRole(user, 'admin');
    await this.audit.record('report.viewed', { actorId: user.id, subjectId: null, details: { report: 'calibration' } });
    return this.reports.calibration();
  }
}

const period = (m?: string) => (!m || m === 'all' ? null : m);
