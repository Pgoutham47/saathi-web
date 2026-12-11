"use client";

import { Checkbox, Field, Select } from "@/components/controls";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui";
import { DISTRICTS } from "@/app/desk/desk-ui";
import { api } from "@/lib/api";
import type { Organisation } from "@/lib/desk-api";

/** GET /reports/pilot: the pilot numbers for one district and one lender (Phase 8). */
interface PilotReport {
  started: number;
  sent: number;
  completed: number;
  approved: number;
  rejected: number;
  funnel: { step: string; reached: number }[];
  dropOuts: { step: string; stoppedHere: number; droppedOut: number; stillWorking: number }[];
  followingTheMoney: { files: number; decided: number; averageRounds: number | null; filesWithNoRounds: number; averageDaysToDecision: number | null; medianDaysToDecision: number | null };
  scope: { idleDays: number };
}

const STEP_NAMES: Record<string, string> = { interview: "Questions", results: "Scheme results", documents: "Documents", review: "Review and yes", sent: "Sent", decision: "Decision" };
const num = (n: number | null | undefined) => (n === null || n === undefined ? "—" : String(n));

/**
 * The pilot: one district, one partner lender. Files started and completed, where people drop out, rounds and days
 * per file, and the two CSV files to send the partner (counts, dates and file ids only: no names or phone numbers).
 */
export function PilotBlock({ month }: { month: string }) {
  const [district, setDistrict] = useState("");
  const [organisation, setOrganisation] = useState("");
  const [allTime, setAllTime] = useState(true);
  const [organisations, setOrganisations] = useState<Organisation[]>([]);
  const [report, setReport] = useState<PilotReport | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api<{ organisations: Organisation[] }>("/desk/admin/organisations")
      .then((s) => setOrganisations(s.organisations.filter((o) => o.kind === "lender")))
      .catch(() => setOrganisations([]));
  }, []);

  const query = new URLSearchParams({ month: allTime ? "all" : month, ...(district ? { district } : {}), ...(organisation ? { organisation } : {}) }).toString();

  useEffect(() => {
    let live = true;
    api<PilotReport>(`/reports/pilot?${query}`)
      .then((r) => {
        if (!live) return;
        setReport(r);
        setFailed(false);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [query]);

  const m = report?.followingTheMoney;
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Pilot: one district, one lender</h2>
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="District">
          <Select size="sm" value={district} onChange={setDistrict} title="District" options={[{ value: "", label: "All districts" }, ...DISTRICTS.map(([key, name]) => ({ value: key, label: name }))]} />
        </Field>
        <Field label="Lender branch">
          <Select size="sm" value={organisation} onChange={setOrganisation} title="Lender branch" options={[{ value: "", label: "All lenders" }, ...organisations.map((o) => ({ value: o.code, label: o.name }))]} />
        </Field>
        <Checkbox checked={allTime} onChange={setAllTime} className="pb-2 text-sm">
          Since the start (not just {month})
        </Checkbox>
      </div>

      {failed && <p className="text-danger">Could not load the pilot numbers.</p>}
      {report && m && (
        <>
          <p>
            Started <b>{report.started}</b> · sent to the lender <b>{report.sent}</b> · completed (decision) <b>{report.completed}</b> · approved <b>{report.approved}</b> · rejected <b>{report.rejected}</b>
          </p>
          <p>
            Following the money: average rounds <b>{num(m.averageRounds)}</b> ({m.filesWithNoRounds} of {m.files} files with none) · days to decision: average <b>{num(m.averageDaysToDecision)}</b>, median <b>{num(m.medianDaysToDecision)}</b> ({m.decided} decided)
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-ink-soft">
                  {["Stopped at", "Stopped", `Dropped out (no step for ${report.scope.idleDays}+ days)`, "Still working"].map((h) => (
                    <th key={h} className="py-1 pr-3 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.dropOuts.map((d) => (
                  <tr key={d.step} className="border-b border-line">
                    <td className="py-1 pr-3">{STEP_NAMES[d.step] ?? d.step}</td>
                    <td className="py-1 pr-3">{d.stoppedHere}</td>
                    <td className="py-1 pr-3">{d.droppedOut}</td>
                    <td className="py-1 pr-3">{d.stillWorking}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <div className="flex flex-wrap gap-4">
        <a href={`/api/reports/pilot/files.csv?${query}`} className="text-brand underline underline-offset-4">Download files CSV (one row per file)</a>
        <a href={`/api/reports/pilot/summary.csv?${query}`} className="text-brand underline underline-offset-4">Download summary CSV</a>
      </div>
    </Card>
  );
}
