import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { AuditService } from '../audit/audit.service.js';
import { calibrationReport } from '../fairness/calibration.js';
import { fairnessReport, FAIRNESS, type GroupFigures } from '../fairness/fairness.js';
import { proxyCheck, type ProtectedDimension, type ProxyRow } from '../fairness/proxy-check.js';
import { CHANGELOG, SCORE_CONFIG } from '../readiness/config.js';
import { NOT_A_DECISION, NOT_CALIBRATED } from '../readiness/score.js';
import { overviewReport, type Period } from './reports.js';
import { filesCsv, pilotReport, summaryCsv, type PilotScope } from './pilot.js';
import { ReportsRepository, type ScoredFile } from './reports.repository.js';

/** The last full month before `now`, as YYYY-MM. */
export function lastFullMonth(now = new Date()) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  return d.toISOString().slice(0, 7);
}

const monthOf = (d: Date) => d.toISOString().slice(0, 7);

function proxyRows(files: ScoredFile[]): ProxyRow[] {
  return files.map((f) => ({
    points: { ...Object.fromEntries(f.score.parts.map((p) => [p.id, p.points])), score: f.score.score },
    groups: Object.fromEntries((['gender', 'social_category', 'is_minority', 'district', 'area'] as ProtectedDimension[]).map((d) => [d, f.groups[d]]).filter(([, v]) => v)),
  }));
}

/** Reports for admins (overview, fairness, calibration) and the public summary on /score. */
@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    private readonly repo: ReportsRepository,
    private readonly audit: AuditService,
  ) {}

  async overview(period: Period) {
    const { applications } = await this.repo.load();
    return overviewReport(applications, period);
  }

  /** The pilot numbers for one district and one lender (either may be left out). */
  async pilot(scope: PilotScope, period: Period, now = new Date()) {
    const { applications } = await this.repo.load(now);
    return pilotReport(applications, scope, period, now);
  }

  /** The pilot numbers as CSV for the partner: one row per file, or the summary. */
  async pilotCsv(kind: 'files' | 'summary', scope: PilotScope, period: Period, labels: { district: string; organisation: string }) {
    const report = await this.pilot(scope, period);
    return kind === 'files' ? filesCsv(report) : summaryCsv(report, labels);
  }

  /** The fairness report for files received in `month`, with the proxy check over every sent file so far. */
  async fairness(month: string) {
    const { files } = await this.repo.load();
    const report = fairnessReport(
      month,
      files
        .filter((f) => monthOf(f.receivedAt) === month)
        .map((f) => ({ receivedAt: f.receivedAt, decidedAt: f.decidedAt, status: f.status, score: f.score.score, band: f.score.band, repayment: f.repayment, groups: f.groups })),
    );
    return { ...report, version: SCORE_CONFIG.version, proxyCheck: proxyCheck(proxyRows(files)) };
  }

  async calibration() {
    const { files } = await this.repo.load();
    return calibrationReport(
      files.filter((f) => f.status === 'loan_given').map((f) => ({ band: f.score.band, score: f.score.score, repayment: f.repayment, months: f.repaymentMonths })),
      SCORE_CONFIG.version,
    );
  }

  /**
   * What /score shows without sign-in: the method and weights, the latest calibration status, and last month's fairness
   * figures by gender and by village/town only (districts and categories are too small to publish), with groups under
   * the minimum size hidden.
   */
  async publicSummary(now = new Date()) {
    // Public and costly (it scores every file): kept for 10 minutes, so it can't be used to load the database.
    const month = lastFullMonth(now);
    if (this.publicCache && this.publicCache.month === month && now.getTime() - this.publicCache.at < 10 * 60_000) return this.publicCache.value;
    const value = await this.buildPublicSummary(now);
    this.publicCache = { month, at: now.getTime(), value };
    return value;
  }

  private publicCache: { month: string; at: number; value: Awaited<ReturnType<ReportsService['buildPublicSummary']>> } | null = null;

  private async buildPublicSummary(now: Date) {
    const month = lastFullMonth(now);
    const [fair, calibration] = await Promise.all([this.fairness(month), this.calibration()]);
    const pick = (g: GroupFigures | { group: string; suppressed: true }) =>
      g.suppressed ? { group: g.group, suppressed: true as const } : { group: g.group, suppressed: false as const, files: g.files, approvalRate: g.approvalRate, readyShare: g.readyShare, medianScore: g.score.median };
    return {
      method: {
        version: SCORE_CONFIG.version,
        publishedOn: SCORE_CONFIG.publishedOn,
        calibrated: SCORE_CONFIG.calibrated,
        label: NOT_CALIBRATED,
        notADecision: NOT_A_DECISION,
        bandCuts: SCORE_CONFIG.bandCuts,
        example: SCORE_CONFIG.example,
        inputs: SCORE_CONFIG.inputs.map((i) => ({ id: i.id, weight: i.weight, name: i.name, measures: i.measures, bands: i.bands, whyNotProxy: i.whyNotProxy, source: i.source })),
        changelog: CHANGELOG,
      },
      calibration: calibration.status === 'ready' ? { status: calibration.status, outcomes: calibration.outcomes, ordered: calibration.ordered, bands: calibration.bands } : calibration,
      fairness: {
        month,
        files: fair.files,
        minGroup: FAIRNESS.minGroup,
        gender: fair.dimensions.gender.map(pick),
        area: fair.dimensions.area.map(pick),
        flagged: fair.gaps.filter((g) => g.flagged && (g.dimension === 'gender' || g.dimension === 'area')).length,
        proxyCheckPassed: fair.proxyCheck.passed,
      },
    };
  }

  /**
   * Runs last month's fairness report on the 1st of each month. A failed proxy check or a flagged gap is logged as an error
   * so it is seen; the run is noted in the history log (counts only).
   */
  @Cron('0 0 6 1 * *', { name: 'monthly-fairness', waitForCompletion: true })
  async monthly(now = new Date()) {
    if (process.env.FAIRNESS_JOB === 'off') return null;
    const month = lastFullMonth(now);
    const report = await this.fairness(month);
    const summary = { month, files: report.files, flagged: report.flagged, proxyCheckPassed: report.proxyCheck.passed };
    if (!report.proxyCheck.passed) this.logger.error(`Proxy check FAILED for the readiness score: ${JSON.stringify(report.proxyCheck.findings.filter((f) => f.level === 'fail'))}`);
    if (report.flagged) this.logger.error(`Fairness report ${month}: ${report.flagged} gap(s) to investigate before the score is used further.`);
    await this.audit.record('fairness.report-run', { details: summary });
    return summary;
  }
}
