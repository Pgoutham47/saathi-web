"use client";

import { useCallback, useEffect, useState } from "react";
import { RowLink } from "@/components/app-shell";
import { Badge, Button, Card, ErrorText, Notice, SectionTitle } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import { api, rupees } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import type { HelperKind } from "@/lib/groups-api";

/** The owner's way in: "Did a helper ask you for money? Tell us". Shown wherever the owner sees their helpers. */
export function ReportMoneyLink() {
  const { t } = useLanguage();
  return <RowLink href="/helper/report" title={t("hrAsk")} detail={t("hrAskDetail")} />;
}

/** What the admin sees of a report. Staff tools are in English for now. */
interface Report {
  id: string;
  status: "open" | "checked";
  amount: number | null;
  note: string | null;
  createdAt: string;
  checkedAt: string | null;
  reporterName: string | null;
  reporterPhone: string | null;
  helper: { id: string; name: string | null; phone: string | null; kind: HelperKind | null; liveLinks: number; pausedLinks: number } | null;
}

const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });

/**
 * Admin: owners who said a helper asked them for money. Mark one checked, or pause the helper's links (they can't act
 * for anyone or ask anyone new) and resume them later. Pausing changes no owner's application.
 */
export function HelperReportsAdmin() {
  const { t } = useLanguage();
  const [reports, setReports] = useState<Report[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setReports((await api<{ reports: Report[] }>("/helpers/reports")).reports);
    } catch (e) {
      setError(t(errorKey(e)));
    }
  }, [t]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function run(id: string, action: "check" | "pause" | "resume") {
    setBusy(true);
    setError(null);
    try {
      setReports((await api<{ reports: Report[] }>(`/helpers/reports/${id}/${action}`, { method: "POST" })).reports);
    } catch (e) {
      setError(t(errorKey(e)));
    } finally {
      setBusy(false);
    }
  }

  const list = reports ?? [];
  const open = list.filter((r) => r.status === "open").length;

  return (
    <Card className="flex min-w-0 flex-col gap-4 p-0">
      <div className="flex flex-col gap-1 px-5 pt-5">
        <SectionTitle detail={`${open} open`}>Helpers asking owners for money</SectionTitle>
        <p className="text-sm text-ink-soft">Saathi is free for owners. Call the owner to check. The helper never sees who reported them.</p>
      </div>
      {error && (
        <div className="px-5">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
      {reports && list.length === 0 && <p className="px-5 pb-5 text-ink-soft">No reports.</p>}
      {list.length > 0 && (
        <ul className="flex flex-col divide-y divide-line border-t border-line">
          {list.map((r) => (
            <li key={r.id} className="flex flex-col gap-2 px-5 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={r.status === "open" ? "danger" : "neutral"}>{r.status === "open" ? "Open" : "Checked"}</Badge>
                {r.helper && r.helper.pausedLinks > 0 && <Badge tone="warn">Helper paused</Badge>}
                <span className="text-sm text-ink-soft">{date.format(new Date(r.createdAt))}</span>
              </div>
              <p>
                <span className="font-semibold">Owner:</span> {r.reporterName ?? "—"} · {r.reporterPhone ?? "—"}
              </p>
              <p>
                <span className="font-semibold">Helper:</span>{" "}
                {r.helper ? `${r.helper.name ?? "—"} · ${r.helper.phone ?? "—"} · ${r.helper.liveLinks} live links` : "Someone else (not a Saathi helper)"}
              </p>
              <p>
                <span className="font-semibold">Asked for:</span> {r.amount ? `₹${rupees(r.amount)}` : "Amount not given"}
              </p>
              {r.note && <p className="text-ink-soft">“{r.note}”</p>}
              <div className="flex flex-wrap gap-2">
                {r.status === "open" && (
                  <Button size="sm" className="!w-auto" disabled={busy} onClick={() => run(r.id, "check")}>
                    Mark checked
                  </Button>
                )}
                {r.helper && r.helper.liveLinks > 0 && (
                  <Button size="sm" variant="secondary" className="!w-auto !border-danger !text-danger" disabled={busy} onClick={() => run(r.id, "pause")}>
                    Pause this helper
                  </Button>
                )}
                {r.helper && r.helper.pausedLinks > 0 && (
                  <Button size="sm" variant="secondary" className="!w-auto" disabled={busy} onClick={() => run(r.id, "resume")}>
                    Resume this helper
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {list.length === 0 && !reports && !error && <p className="px-5 pb-5 text-ink-soft">Loading…</p>}
      {list.length > 0 && (
        <Notice className="mx-5 mb-5">
          <p className="text-sm">Pausing stops the helper acting for anyone and asking anyone new. Owners keep their applications. Resume puts each link back as it was.</p>
        </Notice>
      )}
    </Card>
  );
}
