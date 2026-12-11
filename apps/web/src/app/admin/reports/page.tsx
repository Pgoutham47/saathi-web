"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StaffMessage, StaffShell } from "@/components/staff-shell";
import { MonthPicker } from "@/components/controls";
import { Card, ErrorText, LoadingBlock } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, getMe, type Me } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { PilotBlock } from "./pilot-block";
import type { CalibrationReport, FairnessGroup, FairnessReport, OverviewReport, OverviewSection, Segment } from "@/lib/score-api";

/** The last full month, YYYY-MM. */
function lastMonth() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
}

const inr = (n: number | null) => (n === null ? "—" : `₹${n.toLocaleString("en-IN")}`);
const num = (n: number | null | undefined) => (n === null || n === undefined ? "—" : String(n));
const pct = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `${n}%`);

const STEP_NAMES: Record<string, string> = { interview: "Interview", results: "Results", documents: "Documents", review: "Review and yes", sent: "Sent", decision: "Decision" };
const SEGMENT_NAMES: Record<Segment, string> = { person_self: "Person, on their own", person_helper: "Person, with a helper", group_self: "Group (SHG / enterprise)", group_helper: "Group, with a helper" };
const DIMENSION_NAMES: Record<string, string> = { gender: "Gender", area: "Village or town", district: "District", social_category: "Social category", applicant: "Kind of applicant" };
const METRIC_NAMES: Record<string, string> = { approvalRate: "approval rate", readyShare: "share marked ready", readyRepaidOnTimeRate: "ready files repaid on time" };

/**
 * Admin reports: files started and finished, where people stop, saving per file, rounds and days per file (overall and
 * for people, groups and helper-made applications), the monthly fairness report with the proxy check, and calibration.
 * Staff tools are in English for now, like the scheme rules screen.
 */
export default function ReportsPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [me, setMe] = useState<Me | null>(null);
  const allowed = me !== null;
  // Set after mount: reading the clock while the page is prerendered would freeze it (cacheComponents).
  const [month, setMonth] = useState<string | null>(null);
  const [thisMonth, setThisMonth] = useState<string | undefined>(undefined);
  const [overview, setOverview] = useState<OverviewReport | null>(null);
  const [fairness, setFairness] = useState<FairnessReport | null>(null);
  const [calibration, setCalibration] = useState<CalibrationReport | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);

  useEffect(() => {
    getMe()
      .then((me) => {
        if (me?.user.role !== "admin") return router.replace("/staff");
        setMonth(lastMonth());
        setThisMonth(new Date().toISOString().slice(0, 7));
        setMe(me);
      })
      .catch((e) => setError(errorKey(e)));
  }, [router]);

  useEffect(() => {
    if (!allowed || !month) return;
    let live = true;
    Promise.all([api<OverviewReport>(`/reports/overview?month=${month}`), api<FairnessReport>(`/reports/fairness?month=${month}`), api<CalibrationReport>("/reports/calibration")])
      .then(([o, f, c]) => {
        if (!live) return;
        setOverview(o);
        setFairness(f);
        setCalibration(c);
      })
      .catch((e) => live && setError(errorKey(e)));
    return () => {
      live = false;
    };
  }, [allowed, month]);

  if (!me || !month) return <StaffMessage me={me}>{error && <ErrorText>{t(error)}</ErrorText>}</StaffMessage>;

  return (
    <StaffShell me={me}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Reports</h1>
          <Link href="/score" className="text-sm font-semibold text-brand hover:underline">Public score page →</Link>
        </div>
        <label className="flex w-56 flex-col gap-1.5 text-sm font-semibold">
          Month
          <MonthPicker size="sm" value={month} max={thisMonth} onChange={(v) => v && setMonth(v)} aria-label="Month" />
        </label>
      </div>
      <ErrorText>{error && t(error)}</ErrorText>

      {!overview || !fairness || !calibration ? (
        <LoadingBlock />
      ) : (
        <>
          <PilotBlock month={month} />
          <OverviewBlock title={`All applications, ${month}`} section={overview.all} />
          <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">People, groups and helpers</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-ink-soft">
                    {["Kind", "Started", "Sent", "Finished", "Approved", "Avg rounds", "Avg days to decision", "Saving per file / year"].map((h) => (
                      <th key={h} className="py-1 pr-3 font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(Object.keys(SEGMENT_NAMES) as Segment[]).map((s) => {
                    const x = overview.segments[s];
                    return (
                      <tr key={s} className="border-b border-line">
                        <td className="py-1 pr-3">{SEGMENT_NAMES[s]}</td>
                        <td className="py-1 pr-3">{x.started}</td>
                        <td className="py-1 pr-3">{x.sent}</td>
                        <td className="py-1 pr-3">{x.finished}</td>
                        <td className="py-1 pr-3">{x.approved}</td>
                        <td className="py-1 pr-3">{num(x.followingTheMoney.averageRounds)}</td>
                        <td className="py-1 pr-3">{num(x.followingTheMoney.averageDaysToDecision)}</td>
                        <td className="py-1 pr-3">{inr(x.savings.averagePerFile)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <FairnessBlock report={fairness} />
          <CalibrationBlock report={calibration} />
        </>
      )}
    </StaffShell>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col rounded-xl border border-line bg-white p-4">
      <span className="text-2xl font-bold">{value}</span>
      <span className="text-sm text-ink-soft">{label}</span>
    </div>
  );
}

function OverviewBlock({ title, section }: { title: string; section: OverviewSection }) {
  const top = Math.max(1, section.funnel[0]?.reached ?? 1);
  const money = section.followingTheMoney;
  return (
    <>
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Tile label="Started" value={String(section.started)} />
        <Tile label="Sent to a lender or office" value={String(section.sent)} />
        <Tile label="Finished (decided)" value={String(section.finished)} />
        <Tile label="Approved" value={String(section.approved)} />
        <Tile label="Rejected" value={String(section.rejected)} />
      </div>
      <Card className="flex flex-col gap-3">
        <h3 className="text-lg font-semibold">Where people stop</h3>
        <p className="text-sm text-ink-soft">Applications started this month, by the furthest step reached. &quot;Stopped here&quot; includes people still working on it.</p>
        <ul className="flex flex-col gap-2">
          {section.funnel.map((s) => (
            <li key={s.step} className="grid grid-cols-[8rem_1fr_9rem] items-center gap-3 text-sm">
              <span className="font-semibold">{STEP_NAMES[s.step]}</span>
              <span className="h-4 rounded bg-brand-soft" aria-hidden>
                <span className="block h-4 rounded bg-brand" style={{ width: `${(s.reached / top) * 100}%` }} />
              </span>
              <span>
                {s.reached} reached{s.step !== "decision" ? ` · ${s.stoppedHere} stopped` : ""}
              </span>
            </li>
          ))}
        </ul>
      </Card>
      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="flex flex-col gap-1">
          <h3 className="text-lg font-semibold">Saving per file</h3>
          <p className="text-sm text-ink-soft">Yearly interest the applicant could save if current loans cost the bank example rate (the moneylender comparison).</p>
          <p>Files sent: {section.savings.files} · with a costly loan: {section.savings.filesWithSaving}</p>
          <p>Average per file: {inr(section.savings.averagePerFile)} · middle where there is a saving: {inr(section.savings.medianWhereSaving)}</p>
          <p>Total a year: {inr(section.savings.totalYearly)}</p>
        </Card>
        <Card className="flex flex-col gap-1">
          <h3 className="text-lg font-semibold">Rounds and days per file</h3>
          <p className="text-sm text-ink-soft">Files sent this month: how often the officer had to ask, and the days to a decision.</p>
          <p>Average rounds: {num(money.averageRounds)} · files with no rounds: {money.filesWithNoRounds} of {money.files}</p>
          <p>Decided: {money.decided} · average days: {num(money.averageDaysToDecision)} · middle: {num(money.medianDaysToDecision)}</p>
        </Card>
      </div>
    </>
  );
}

function FairnessBlock({ report }: { report: FairnessReport }) {
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold">Fairness report, {report.month}</h2>
        <p className="text-sm text-ink-soft">
          Files received this month: {report.files}. Score version {report.version}, not yet calibrated. Groups (and rates) with fewer than {report.minGroup} files are hidden, plus one more when only one would be.
          Gender, category and region are used here only to check fairness, never in the score.
        </p>
      </div>
      <div className={`rounded-lg px-3 py-2 ${report.proxyCheck.passed ? "bg-brand-soft" : "bg-danger-soft text-danger-dark"}`}>
        <p className="font-semibold">Proxy check (all sent files, {report.proxyCheck.rows}): {report.proxyCheck.passed ? "passed" : "FAILED"}</p>
        {report.proxyCheck.largest && (
          <p className="text-sm">
            Largest difference: {report.proxyCheck.largest.input} by {report.proxyCheck.largest.dimension} = {report.proxyCheck.largest.group} (SMD {report.proxyCheck.largest.smd}). Fails at 0.5 when clearly not chance; watch from 0.25.
          </p>
        )}
        {report.proxyCheck.findings.slice(0, 6).map((f) => (
          <p key={`${f.input}-${f.dimension}-${f.group}`} className="text-sm">
            {f.level.toUpperCase()}: {f.input} ~ {f.dimension} = {f.group} (n {f.n}, SMD {f.smd})
          </p>
        ))}
      </div>
      {report.gaps.filter((g) => g.flagged).length > 0 ? (
        <div className="rounded-xl border border-note-line bg-note px-3 py-2">
          <p className="font-semibold">{report.flagged} gap(s) over 10 points to investigate before the score is used further:</p>
          {report.gaps
            .filter((g) => g.flagged)
            .map((g) => (
              <p key={`${g.dimension}-${g.metric}`} className="text-sm">
                {DIMENSION_NAMES[g.dimension]}, {METRIC_NAMES[g.metric]}: {g.highest.group} {g.highest.value}% vs {g.lowest.group} {g.lowest.value}% ({g.points} points)
              </p>
            ))}
        </div>
      ) : (
        <p className="rounded-xl border border-brand/15 bg-brand-tint px-3 py-2">No gaps over 10 points between shown groups.</p>
      )}
      {(Object.keys(DIMENSION_NAMES) as (keyof FairnessReport["dimensions"])[]).map((d) => (
        <GroupTable key={d} title={DIMENSION_NAMES[d]} groups={report.dimensions[d]} />
      ))}
    </Card>
  );
}

function GroupTable({ title, groups }: { title: string; groups: FairnessGroup[] }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="font-semibold">{title}</h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[44rem] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-ink-soft">
              {["Group", "Files", "Decided", "Approved", "Marked ready", "Score: middle (quarters)", "Bands R / G / N", "Avg days", "Ready repaid on time"].map((h) => (
                <th key={h} className="py-1 pr-3 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <tr key={g.group} className="border-b border-line">
                <td className="py-1 pr-3">{g.group.replaceAll("_", " ")}</td>
                {g.suppressed ? (
                  <td colSpan={8} className="py-1 text-ink-soft">Hidden (too few files)</td>
                ) : (
                  <>
                    <td className="py-1 pr-3">{g.files}</td>
                    <td className="py-1 pr-3">{g.decided}</td>
                    <td className="py-1 pr-3">{pct(g.approvalRate)}</td>
                    <td className="py-1 pr-3">{pct(g.readyShare)}</td>
                    <td className="py-1 pr-3">{g.score ? `${g.score.median} (${g.score.q1}–${g.score.q3})` : "—"}</td>
                    <td className="py-1 pr-3">{g.bands ? `${g.bands.ready} / ${g.bands.getting_there} / ${g.bands.needs_work}` : "—"}</td>
                    <td className="py-1 pr-3">{num(g.averageDaysToDecision)}</td>
                    <td className="py-1 pr-3">{pct(g.readyRepaidOnTimeRate)}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CalibrationBlock({ report }: { report: CalibrationReport }) {
  return (
    <Card className="flex flex-col gap-2">
      <h2 className="text-xl font-semibold">Calibration</h2>
      {report.status === "not_enough_outcomes" ? (
        <p>Not enough outcomes yet: {report.outcomes} of the {report.needed} loans with a repayment record needed. The score stays labelled &quot;not yet calibrated&quot;.</p>
      ) : (
        <>
          <p>{report.outcomes} loans with repayment records (worst outcome so far per loan).</p>
          <ul className="list-disc pl-5">
            {report.bands.map((b) => (
              <li key={b.band}>
                {b.band.replaceAll("_", " ")}: {b.loans} loans, on time {pct(b.onTimeRate)}
              </li>
            ))}
          </ul>
          {report.byCheckpoint && <p className="text-sm text-ink-soft">By latest checkpoint: {report.byCheckpoint.map((c) => `${c.months} months: ${c.loans} (${pct(c.onTimeRate)} on time)`).join(" · ")}</p>}
          <p className={report.ordered === false ? "text-danger" : ""}>
            {report.ordered === null ? "Too few loans per band to compare yet." : report.ordered ? "Higher bands repay on time at least as often as lower ones." : "Higher bands do NOT repay better: review the weights before using the score further."}
          </p>
        </>
      )}
    </Card>
  );
}
