"use client";

import { useEffect, useState } from "react";
import { Fold } from "@/components/app-shell";
import { Badge, Button, Card, ErrorText, Notice, Spinner } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, rupees } from "@/lib/api";
import { errorKey } from "@/lib/errors";

/** Words for both readers: English, and the applicant's own language. */
interface Said {
  en: string;
  local: string;
}

/** Worked out by Saathi's fixed rules on the API, never by the AI. Rupees. */
interface EscapeNumbers {
  newRatePercent: number;
  newMonths: number;
  loans: {
    ref: string;
    loanId: string;
    lenderType: string;
    amount: number;
    ratePercent: number;
    yearlyCostNow: number;
    yearlyCostNew: number;
    savingPerYear: number;
    savingPerMonth: number;
    costly: boolean;
  }[];
  costly: { amount: number; yearlyCostNow: number; yearlyCostNew: number; savingPerYear: number; savingPerMonth: number };
  newLoan: { amount: number; instalment: number } | null;
  safeInstalment: number | null;
  carry: "yes" | "no" | "unknown";
  spare: number | null;
  monthsToClear: number | null;
  purposeIsRepay: boolean;
}

/** What GET /applications/:id/team/moneylender-escape returns. */
export interface EscapeView {
  agent: "moneylender_escape";
  status: "none" | "waiting" | "running" | "done" | "failed" | "off";
  /** Off because the owner hasn't said yes to AI; they can turn it on in Me. */
  aiOff?: boolean;
  numbers: EscapeNumbers | null;
  report: { summary: Said; steps: { text: Said; loans: string[] }[]; risks: { text: Said; loans: string[] }[] } | null;
  questions: { id: string; question: Said; about: string[]; answer: string | null }[];
  error: string | null;
  finishedAt: string | null;
}

/** How often to look again while the plan is being made. */
const POLL_MS = 4000;

/**
 * The moneylender escape on the choose screen, under the owner's current loans: what the costly loans cost now and on
 * the new loan, whether the income can carry it, and the AI's plan, risks and questions. Shows nothing without a
 * costly loan. It reloads when `version` changes (loans or the choice) and while the plan is being made.
 */
export function MoneylenderEscape({ applicationId, version }: { applicationId: string; version: string }) {
  const { t, language } = useLanguage();
  const [view, setView] = useState<EscapeView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const working = view?.status === "waiting" || view?.status === "running";
  useEffect(() => {
    let live = true;
    const fetchView = () =>
      api<EscapeView>(`/applications/${applicationId}/team/moneylender-escape`).then(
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

  if (!view || view.status === "none" || !view.numbers) return error ? <ErrorText>{error}</ErrorText> : null;

  async function act(path: string, body: unknown) {
    setBusy(true);
    setError(null);
    try {
      setView(await api<EscapeView>(`/applications/${applicationId}/team/moneylender-escape/${path}`, { method: "POST", body }));
    } catch (e) {
      setError(t(errorKey(e)));
    } finally {
      setBusy(false);
    }
  }

  const n = view.numbers;
  const report = view.report;
  const local = (s: Said) => (language === "en" ? s.en : s.local);
  const date = (d: string) => new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(d));
  const costly = n.loans.filter((l) => l.costly);
  const open = view.questions.filter((q) => q.answer === null);
  const answered = view.questions.filter((q) => q.answer !== null);
  const loanName = (ref: string) => {
    const loan = n.loans.find((l) => l.ref === ref);
    return loan ? t("escapeLoan", { lender: t(`lender.${loan.lenderType}` as MessageKey), amount: rupees(loan.amount), rate: String(loan.ratePercent) }) : null;
  };
  const about = (refs: string[]) => {
    const names = refs.map(loanName).filter(Boolean);
    return names.length ? <span className="block text-sm text-ink-soft">↳ {names.join(" · ")}</span> : null;
  };

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{t("escapeTitle")}</h2>
          <Badge tone="neutral">AI</Badge>
        </div>
        <p className="text-ink-soft">{t("escapeIntro")}</p>
      </div>

      {n.purposeIsRepay && (
        <Notice tone="warn">
          <p>{t("escapePurposeRepay")}</p>
        </Notice>
      )}

      {/* Fixed rules' numbers: shown at once, before and while the AI writes. */}
      <ul className="flex flex-col gap-3">
        {costly.map((l) => (
          <li key={l.ref} className="flex flex-col gap-0.5">
            <span className="font-medium">{loanName(l.ref)}</span>
            <span>{t("escapeNow", { cost: rupees(l.yearlyCostNow) })}</span>
            <span>{t("escapeNew", { rate: String(n.newRatePercent), cost: rupees(l.yearlyCostNew) })}</span>
            <strong className="text-brand">{t("escapeSaving", { month: rupees(l.savingPerMonth), year: rupees(l.savingPerYear) })}</strong>
          </li>
        ))}
      </ul>
      {costly.length > 1 && (
        <p className="font-semibold text-brand">{t("escapeTotal", { month: rupees(n.costly.savingPerMonth), year: rupees(n.costly.savingPerYear) })}</p>
      )}

      <div className="flex flex-col gap-1">
        {n.newLoan && <p>{t("escapeInstalment", { amount: rupees(n.newLoan.amount), instalment: rupees(n.newLoan.instalment), months: String(n.newMonths) })}</p>}
        {n.carry === "yes" && n.spare !== null && (
          <p>
            {t("escapeCarryYes", { spare: rupees(n.spare) })} {n.monthsToClear !== null && t("escapeClear", { months: String(n.monthsToClear) })}
          </p>
        )}
        {n.carry === "no" && n.safeInstalment !== null && <p className="text-warn">{t("escapeCarryNo", { safe: rupees(n.safeInstalment) })}</p>}
        {n.carry === "unknown" && <p className="text-ink-soft">{t("escapeCarryUnknown")}</p>}
        <p className="text-sm text-ink-soft">{t("escapeExample", { rate: String(n.newRatePercent) })}</p>
      </div>

      <Notice>
        <p>{t("escapeRule")}</p>
      </Notice>

      {view.status === "off" && <p className="text-ink-soft">{t(view.aiOff ? "aiOffCard" : "escapeOff")}</p>}

      {working && (
        <p className="flex items-center gap-2 text-ink-soft" role="status">
          <Spinner className="size-4" />
          {report ? t("escapeUpdating") : t("escapeWorking")}
        </p>
      )}

      {view.status === "failed" && (
        <div className="flex flex-col gap-2">
          <ErrorText>{t("escapeFailed")}</ErrorText>
          <Button variant="secondary" size="md" className="w-auto self-start" busy={busy} onClick={() => void act("rerun", {})}>
            {t("teamRetry")}
          </Button>
        </div>
      )}

      {report && (
        <>
          <p className="font-semibold">{local(report.summary)}</p>
          <div>
            <h3 className="font-semibold">{t("escapeSteps")}</h3>
            <ol className="mt-2 flex list-decimal flex-col gap-2 pl-5">
              {report.steps.map((s, i) => (
                <li key={i}>
                  {local(s.text)}
                  {about(s.loans)}
                </li>
              ))}
            </ol>
          </div>
          {report.risks.length > 0 && (
            <div className="rounded-xl border border-note-line bg-note p-4">
              <h3 className="font-semibold text-warn">{t("escapeRisks")}</h3>
              <ul className="mt-2 flex flex-col gap-2">
                {report.risks.map((r, i) => (
                  <li key={i}>
                    {local(r.text)}
                    {about(r.loans)}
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
                {about(q.about)}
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
        <Fold title={t("escapeInEnglish")}>
          <div className="flex flex-col gap-2 text-sm" lang="en">
            <p className="font-semibold">{report.summary.en}</p>
            <ol className="flex list-decimal flex-col gap-1 pl-5">
              {report.steps.map((s, i) => <li key={i}>{s.text.en}</li>)}
            </ol>
            <ul className="flex list-disc flex-col gap-1 pl-5">
              {report.risks.map((r, i) => <li key={i}>{r.text.en}</li>)}
            </ul>
          </div>
        </Fold>
      )}

      {view.status !== "off" && (
        <p className="text-sm text-ink-soft">
          {t("escapeAiNote")}
          {view.finishedAt && report && <> · {t("teamWritten", { date: date(view.finishedAt) })}</>}
        </p>
      )}
    </Card>
  );
}
