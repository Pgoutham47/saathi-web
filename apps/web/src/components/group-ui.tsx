"use client";

import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import type { ApplicationSummary } from "@/lib/groups-api";

/** Phase 6 bits shared by the group, helper and federation screens. */

export const fieldClass = "field text-lg";

/** A labelled control; the same one every form uses. */
export { Field } from "@/components/controls";

/** Where an application stands, in one or two short lines: stuck first, then what it waits for. */
export function SummaryLine({ summary }: { summary: ApplicationSummary | null }) {
  const { t } = useLanguage();
  if (!summary) return <p className="text-ink-soft">{t("gNoApplication")}</p>;
  const reasons = [...new Set([...summary.alerts.map((a) => a.reason), ...summary.waitingFor.map((w) => w.kind)])];
  return (
    <div className="flex flex-col gap-1">
      <p className="flex flex-wrap items-center gap-2">
        {summary.stuck && <span className="rounded-full bg-danger px-2.5 py-0.5 text-[13px] font-semibold text-white">{t("gStuck")}</span>}
        <span>
          {summary.fileStatus
            ? t("gSent", { status: t(`deskStatus.${summary.fileStatus}` as MessageKey) })
            : t("gStage", { stage: t(`gStage.${summary.stage}` as MessageKey) })}
        </span>
      </p>
      {reasons.length > 0 && (
        <p className="text-sm text-ink-soft">
          {reasons.map((r) => t(`gReason.${r}` as MessageKey)).join(" · ")}
          {summary.daysWaiting > 0 && ` · ${t("gWaitingDays", { days: String(summary.daysWaiting) })}`}
        </p>
      )}
    </div>
  );
}

/** How many people a helper helps, in words: "1 person", "3 people". */
export function peopleCount(t: ReturnType<typeof useLanguage>["t"], n: number) {
  return n === 1 ? t("gFedHelperClientsOne") : t("gFedHelperClients", { n: String(n) });
}

/** Reads an API refusal ("acting-ended", "stop-helping-first", …) into a message key. */
export function refusalKey(error: unknown): MessageKey | null {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("acting-ended") || message.includes("not-linked")) return "gActingEnded";
  if (message.includes("stop-helping-first")) return "gStopFirst";
  if (message.includes("not-a-helper")) return "gNotAHelper";
  if (message.includes("has-own-applications")) return "gFedHasOwn";
  if (message.includes("not-in-a-federation")) return "gFedNotIn";
  return null;
}
