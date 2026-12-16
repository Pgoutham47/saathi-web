"use client";

import { useEffect, useState } from "react";
import { Fold } from "@/components/app-shell";
import { Badge, Button, Card, ErrorText, Spinner } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, rupees } from "@/lib/api";
import { errorKey } from "@/lib/errors";

/** Words for both readers: English for the bank, and the applicant's own language. */
interface Said {
  en: string;
  local: string;
}

type Cited =
  | { kind: "txn"; date: string; amount: number; direction: "in" | "out"; party: string | null; account: string; counted: boolean }
  | { kind: "photo"; photoKind: string; documentId: string }
  | { kind: "answer"; question: Said; answer: string }
  | { kind: "summary" };

/** What GET /applications/:id/team returns. */
export interface TeamView {
  agent: "income_detective";
  status: "none" | "waiting" | "running" | "done" | "failed" | "off";
  /** Off because the owner hasn't said yes to AI; they can turn it on in Me. */
  aiOff?: boolean;
  report: {
    summary: Said;
    points: { claim: Said; evidence: string[]; strength: "strong" | "medium" | "weak" }[];
    concerns: { text: Said; evidence: string[] }[];
    cited: Record<string, Cited>;
  } | null;
  questions: { id: string; question: Said; about: string[]; answer: string | null }[];
  error: string | null;
  finishedAt: string | null;
  photos: boolean;
}

const STRENGTH_TONE = { strong: "solid", medium: "brand", weak: "neutral" } as const;
/** How often to look again while the detective is working. */
const POLL_MS = 4000;
/** Proof lines shown under each point; the rest are counted. */
const MAX_PROOF_LINES = 3;

/**
 * The income detective's findings on the proof of income screen: how the business earns, with the proof for each
 * point, what a bank may question, and questions only the owner can answer. It reloads when `version` changes (a file
 * was added or removed) and while the detective is working.
 */
export function IncomeDetective({ applicationId, version, photoKindLabel }: { applicationId: string; version: string; photoKindLabel: (kind: string) => string }) {
  const { t, language } = useLanguage();
  const [view, setView] = useState<TeamView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Loads when the files change, and again every few seconds while the detective is working.
  const working = view?.status === "waiting" || view?.status === "running";
  useEffect(() => {
    let live = true;
    const fetchView = () =>
      api<TeamView>(`/applications/${applicationId}/team`).then(
        (v) => live && setView(v),
        (e: unknown) => live && setError(t(errorKey(e))),
      );
    if (!working) void fetchView();
    const timer = working ? setInterval(() => void fetchView(), POLL_MS) : undefined;
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [applicationId, version, working, t]);

  if (!view || view.status === "none") return error ? <ErrorText>{error}</ErrorText> : null;

  async function act(path: string, body: unknown) {
    setBusy(true);
    setError(null);
    try {
      setView(await api<TeamView>(`/applications/${applicationId}/team/${path}`, { method: "POST", body }));
    } catch (e) {
      setError(t(errorKey(e)));
    } finally {
      setBusy(false);
    }
  }

  const local = (s: Said) => (language === "en" ? s.en : s.local);
  const date = (d: string) => new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(d));
  const report = view.report;

  function proof(id: string) {
    const c = report?.cited[id];
    if (!c) return null;
    if (c.kind === "summary") return t("teamCited.summary");
    if (c.kind === "photo") return t("teamCited.photo", { kind: photoKindLabel(c.photoKind) });
    if (c.kind === "answer") return t("teamCited.answer", { answer: c.answer });
    const line = t(c.direction === "in" ? "teamCited.in" : "teamCited.out", { date: date(c.date), amount: `₹${rupees(c.amount)}` });
    return [line, c.party, c.counted ? null : t("teamCited.notCounted")].filter(Boolean).join(" · ");
  }

  function proofList(ids: string[]) {
    const lines = ids.map((id) => [id, proof(id)] as const).filter(([, line]) => line);
    if (!lines.length) return null;
    return (
      <ul className="mt-1 flex flex-col gap-0.5 text-sm text-ink-soft" aria-label={t("teamProof")}>
        {lines.slice(0, MAX_PROOF_LINES).map(([id, line]) => (
          <li key={id}>↳ {line}</li>
        ))}
        {lines.length > MAX_PROOF_LINES && <li>↳ {t("teamMore", { count: String(lines.length - MAX_PROOF_LINES) })}</li>}
      </ul>
    );
  }

  const open = view.questions.filter((q) => q.answer === null);
  const answered = view.questions.filter((q) => q.answer !== null);

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{t("teamTitle")}</h2>
          <Badge tone="neutral">AI</Badge>
        </div>
        <p className="text-ink-soft">{t("teamIntro")}</p>
      </div>

      {view.status === "off" && <p className="text-ink-soft">{t(view.aiOff ? "aiOffCard" : "teamOff")}</p>}

      {working && (
        <p className="flex items-center gap-2 text-ink-soft" role="status">
          <Spinner className="size-4" />
          {report ? t("teamUpdating") : t("teamWorking")}
        </p>
      )}

      {view.status === "failed" && (
        <div className="flex flex-col gap-2">
          <ErrorText>{t("teamFailed")}</ErrorText>
          <Button variant="secondary" size="md" className="w-auto self-start" busy={busy} onClick={() => void act("rerun", {})}>
            {t("teamRetry")}
          </Button>
        </div>
      )}

      {report && (
        <>
          <p className="font-semibold">{local(report.summary)}</p>
          <ul className="flex flex-col gap-3">
            {report.points.map((p, i) => (
              <li key={i} className="flex flex-col">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <span className="min-w-0 flex-1">{local(p.claim)}</span>
                  <Badge tone={STRENGTH_TONE[p.strength]}>{t(`teamStrength.${p.strength}` as MessageKey)}</Badge>
                </div>
                {proofList(p.evidence)}
              </li>
            ))}
          </ul>

          {report.concerns.length > 0 && (
            <div className="rounded-xl border border-note-line bg-note p-4">
              <h3 className="font-semibold text-warn">{t("teamConcerns")}</h3>
              <p className="text-sm text-ink-soft">{t("teamConcernsHint")}</p>
              <ul className="mt-2 flex flex-col gap-3">
                {report.concerns.map((c, i) => (
                  <li key={i}>
                    <span>{local(c.text)}</span>
                    {proofList(c.evidence)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      {open.length > 0 && !working && (
        <div className="flex flex-col gap-3">
          <h3 className="font-semibold">{t("teamQuestions")}</h3>
          {open.map((q) => (
            <form
              key={q.id}
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const answer = String(new FormData(e.currentTarget).get("answer") ?? "").trim();
                if (answer) void act(`questions/${q.id}`, { answer });
              }}
            >
              <label className="flex flex-col gap-1">
                <span>{local(q.question)}</span>
                {proofList(q.about)}
                <textarea name="answer" required maxLength={500} rows={2} className="field mt-1" aria-label={t("teamAnswer")} placeholder={t("teamAnswer")} />
              </label>
              <Button type="submit" variant="secondary" size="md" className="w-auto self-start" busy={busy}>
                {t("teamSend")}
              </Button>
            </form>
          ))}
        </div>
      )}

      {answered.length > 0 && (
        <ul className="flex flex-col gap-2 text-sm">
          {answered.map((q) => (
            <li key={q.id}>
              <span className="text-ink-soft">{local(q.question)}</span>
              <br />
              {t("teamAnswered", { answer: q.answer! })}
            </li>
          ))}
        </ul>
      )}

      <ErrorText>{error}</ErrorText>

      {report && language !== "en" && (
        <Fold title={t("teamForBank")}>
          <div className="flex flex-col gap-2 text-sm" lang="en">
            <p className="font-semibold">{report.summary.en}</p>
            <ul className="flex list-disc flex-col gap-1 pl-5">
              {report.points.map((p, i) => <li key={i}>{p.claim.en}</li>)}
              {report.concerns.map((c, i) => <li key={`c${i}`}>{c.text.en}</li>)}
            </ul>
          </div>
        </Fold>
      )}

      {view.status !== "off" && (
        <p className="text-sm text-ink-soft">
          {t("teamAiNote")} {view.photos && t("teamPhotosNote")}
          {view.finishedAt && report && <> · {t("teamWritten", { date: date(view.finishedAt) })}</>}
        </p>
      )}
    </Card>
  );
}
