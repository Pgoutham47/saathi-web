"use client";

import Link from "next/link";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import type { Journey, JourneyStep, StepId } from "@/lib/journey";

const BUTTON = "flex min-h-12 w-full items-center justify-center rounded-xl px-5 py-3 text-center text-lg font-semibold";
const PRIMARY = `${BUTTON} bg-brand text-white hover:bg-brand-dark`;

const MARK: Record<JourneyStep["state"], string> = { done: "✓", now: "", optional: "", locked: "" };
const DOT: Record<JourneyStep["state"], string> = {
  done: "bg-brand text-white",
  now: "bg-white text-brand border-2 border-brand",
  optional: "bg-white text-ink-soft border-2 border-line",
  locked: "bg-line text-ink-soft",
};

/** Steps that can be opened again to fix something, until the file is sent. */
const CHANGEABLE = new Set<StepId>(["choose", "income", "documents"]);

/** The home screen's list: every step with its state, one Continue button, and Change on finished steps. */
export function StepList({ journey, continueButton = true }: { journey: Journey; continueButton?: boolean }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-4">
      <p className="text-ink-soft">{journey.sent ? t("journeySentNote") : t("journeyIntro")}</p>
      <ol className="flex flex-col gap-3">
        {journey.steps.map((s) => (
          <li key={s.id} className="flex items-center gap-3">
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${DOT[s.state]}`} aria-hidden>
              {MARK[s.state] || s.number}
            </span>
            <span className="flex flex-1 flex-col">
              <span className={s.state === "locked" ? "text-ink-soft" : s.state === "now" ? "font-semibold" : ""}>{t(`journey.${s.id}` as MessageKey)}</span>
              <span className={`text-sm ${s.state === "now" ? "text-brand" : "text-ink-soft"}`}>{t(`journeyState.${journey.sent && s.state === "optional" ? "skipped" : s.state}` as MessageKey)}</span>
            </span>
            {!journey.sent && (s.state === "optional" || (s.state === "done" && CHANGEABLE.has(s.id))) && (
              <Link href={s.href} className="shrink-0 text-brand underline underline-offset-4">
                {s.state === "optional" ? t("journeyOpen") : t("journeyChange")}
              </Link>
            )}
          </li>
        ))}
      </ol>
      {continueButton && journey.next && (
        <Link href={journey.next.href} className={PRIMARY}>
          {t("journeyContinue")}: {t(`journey.${journey.next.id}` as MessageKey)}
        </Link>
      )}
    </div>
  );
}

/** The steps as tiles, for the dashboard on a laptop: number, name, state, and Change or Open where it can be used. */
export function StepTiles({ journey }: { journey: Journey }) {
  const { t } = useLanguage();
  return (
    <ol className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
      {journey.steps.map((s) => {
        const action = !journey.sent && (s.state === "optional" || s.state === "now" || (s.state === "done" && CHANGEABLE.has(s.id)));
        return (
          <li
            key={s.id}
            className={`flex flex-col gap-3 rounded-2xl border p-4 ${s.state === "now" ? "border-brand/50 bg-brand-tint ring-2 ring-brand/10" : s.state === "locked" ? "border-line bg-paper/60" : "border-line bg-white"}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${DOT[s.state]}`} aria-hidden>
                {MARK[s.state] || s.number}
              </span>
              <span className={`text-xs font-semibold ${s.state === "now" ? "text-brand" : "text-ink-soft"}`}>
                {t(`journeyState.${journey.sent && s.state === "optional" ? "skipped" : s.state}` as MessageKey)}
              </span>
            </div>
            <span className={`font-semibold leading-snug ${s.state === "locked" ? "text-ink-soft" : ""}`}>{t(`journey.${s.id}` as MessageKey)}</span>
            {action && (
              <Link href={s.href} className="mt-auto self-start text-sm font-semibold text-brand underline-offset-4 hover:underline">
                {s.state === "now" ? t("journeyContinue") : s.state === "optional" ? t("journeyOpen") : t("journeyChange")} →
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Shown in place of a page that can't be changed once the file is sent. */
export function LockedNote() {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-note-line bg-note p-4">
      <p>{t("journeyLocked")}</p>
      <Link href="/home" className="font-medium text-brand underline underline-offset-4">
        {t("journeyToHome")}
      </Link>
    </div>
  );
}
