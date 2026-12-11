"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api } from "@/lib/api";
import type { ReadinessScore } from "@/lib/score-api";

const BAND_STYLE: Record<ReadinessScore["band"], string> = {
  ready: "bg-brand text-white",
  getting_there: "bg-note text-ink",
  needs_work: "bg-paper text-ink border border-line",
};

/**
 * The readiness score with a plain reason for every part, labelled "not yet calibrated". `audience` picks the note:
 * the applicant also sees what would raise it; the officer sees that it never decides anything.
 */
export function ReadinessCard({ path, audience }: { path: string; audience: "applicant" | "desk" }) {
  const { t, language } = useLanguage();
  const [score, setScore] = useState<ReadinessScore | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    api<ReadinessScore>(path)
      .then((s) => live && setScore(s))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [path]);

  if (failed) return <Card className="text-ink-soft">{t("scoreUnavailable")}</Card>;
  if (!score) return null;

  const tips = audience === "applicant" && !score.sent ? [...new Set(score.parts.flatMap((p) => (p.tip ? [p.tip[language]] : [])))] : [];
  const note = audience === "desk" ? t("scoreDeskNote") : score.sent ? t("scoreSentNote") : t("scoreLiveNote");

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{t("fileCheck")}</h2>
      <ul className="grid gap-2">
        {["documents_complete", "income_trust", "instalment_cover"].map((id) => {
          const part = score.parts.find((p) => p.id === id);
          return part && <li key={id}>{part.reason[language]}</li>;
        })}
      </ul>
      <details>
        <summary className="cursor-pointer text-brand">{t("seeScore")}</summary>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">{t("scoreTitle")}</h2>
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${BAND_STYLE[score.band]}`}>{t(`scoreBand.${score.band}` as MessageKey)}</span>
        </div>
        <p className="text-3xl font-bold" aria-label={t("scoreOutOf", { score: String(score.score) })}>
          {score.score}
          <span className="text-lg font-normal text-ink-soft"> / 100</span>
        </p>
        <p className="rounded-xl border border-note-line bg-note px-3 py-2 text-sm">⚠ {score.label[language]}</p>
        <ul className="flex flex-col gap-2">
          {score.parts.map((p) => (
            <li key={p.id} className="flex items-start justify-between gap-3 border-t border-line pt-2">
              <span>{p.reason[language]}</span>
              <span className="shrink-0 text-sm font-semibold text-ink-soft">{t("scorePoints", { points: String(p.points), weight: String(p.weight) })}</span>
            </li>
          ))}
        </ul>
        {tips.length > 0 && (
          <div className="flex flex-col gap-1">
            <h3 className="font-semibold">{t("scoreRaise")}</h3>
            <ul className="list-disc pl-5">
              {tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </div>
        )}
        <p className="text-sm text-ink-soft">{score.notADecision[language]}</p>
        <p className="text-sm text-ink-soft">{note}</p>
        <Link href="/score" className="self-start text-brand underline underline-offset-4">
          {t("scoreHowLink")}
        </Link>
      </details>
    </Card>
  );
}
