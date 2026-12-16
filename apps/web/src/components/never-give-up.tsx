"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge, Button, buttonClass, ErrorText, Spinner } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, type Text } from "@/lib/api";
import type { ApplicantRequest } from "@/lib/desk-api";
import { errorKey } from "@/lib/errors";

/** Words for both readers: English, and the owner's own language. */
interface Said {
  en: string;
  local: string;
}

type Place = "reply" | "next_option" | "helper" | "office" | "none";

/** What GET /applications/:id/team/never-give-up returns. */
interface NeverGiveUpView {
  agent: "never_give_up";
  case: "sent_back" | "rejected" | null;
  status: "none" | "waiting" | "running" | "done" | "failed" | "off";
  report: {
    case: "sent_back" | "rejected";
    headline: Said;
    requests: { requestId: string; meaning: Said; bring: Said; where: Place }[];
    reason: Said | null;
    fixes: { text: Said; where: Place }[];
    nextOption: { path: "scheme" | "bank_loan"; schemeId: string | null; status: "eligible" | "maybe" | null; name: Text | null; words: Said | null } | null;
    nextStep: Said | null;
  } | null;
  questions: { id: string; question: Said; about: string[]; answer: string | null }[];
  error: string | null;
  finishedAt: string | null;
}

/** How often to look again while the agent is working. */
const POLL_MS = 4000;

/**
 * The never give up agent on the status screen, once a bank or office sends the file back or says no: what each
 * request means and what to bring, or why they said no, what to fix, and the next option Saathi's rules found.
 * It reloads when `version` changes (a new step on the file) and while the agent is working. Advice only.
 */
export function NeverGiveUp({ applicationId, version, requests }: { applicationId: string; version: string; requests: ApplicantRequest[] }) {
  const { t, language } = useLanguage();
  const [view, setView] = useState<NeverGiveUpView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const working = view?.status === "waiting" || view?.status === "running";
  useEffect(() => {
    let live = true;
    const fetchView = () =>
      api<NeverGiveUpView>(`/applications/${applicationId}/team/never-give-up`).then(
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

  // Nothing to say (the file is moving), or the AI is off: the status above says enough.
  if (!view || !view.case || view.status === "none" || view.status === "off") return error ? <ErrorText>{error}</ErrorText> : null;

  async function act(path: string, body: unknown) {
    setBusy(true);
    setError(null);
    try {
      setView(await api<NeverGiveUpView>(`/applications/${applicationId}/team/never-give-up/${path}`, { method: "POST", body }));
    } catch (e) {
      setError(t(errorKey(e)));
    } finally {
      setBusy(false);
    }
  }

  const local = (s: Said) => (language === "en" ? s.en : s.local);
  const date = (d: string) => new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: "medium" }).format(new Date(d));
  const where = (p: Place) => (p === "none" ? null : <p className="text-sm font-medium text-brand">→ {t(`nguWhere.${p}` as MessageKey)}</p>);
  const itemOf = (id: string) => {
    const r = requests.find((x) => x.id === id);
    return r?.document ? r.document[language] : t("nguTheirQuestion");
  };
  const report = view.report;
  const next = report?.nextOption;
  const open = view.questions.filter((q) => q.answer === null);
  const answered = view.questions.filter((q) => q.answer !== null);

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4" aria-labelledby="never-give-up-title">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="never-give-up-title" className="text-lg font-semibold">
            {t("nguTitle")}
          </h3>
          <Badge tone="neutral">AI</Badge>
        </div>
        <p className="text-ink-soft">{t(`nguIntro.${view.case}` as MessageKey)}</p>
      </div>

      {working && (
        <p className="flex items-center gap-2 text-ink-soft" role="status">
          <Spinner className="size-4" />
          {report ? t("nguUpdating") : t("nguWorking")}
        </p>
      )}

      {view.status === "failed" && (
        <div className="flex flex-col gap-2">
          <ErrorText>{t("nguFailed")}</ErrorText>
          <Button variant="secondary" size="md" className="w-auto self-start" busy={busy} onClick={() => void act("rerun", {})}>
            {t("nguRetry")}
          </Button>
        </div>
      )}

      {report && (
        <>
          <p className="font-semibold">{local(report.headline)}</p>

          {report.requests.map((r) => (
            <div key={r.requestId} className="flex flex-col gap-1 rounded-xl bg-brand-tint px-4 py-3">
              <p className="text-sm text-ink-soft">{t("nguAbout", { item: itemOf(r.requestId) })}</p>
              <p>
                <span className="font-semibold">{t("nguMeaning")}: </span>
                {local(r.meaning)}
              </p>
              <p>
                <span className="font-semibold">{t("nguBring")}: </span>
                {local(r.bring)}
              </p>
              {where(r.where)}
            </div>
          ))}

          {report.reason && (
            <div className="flex flex-col gap-1">
              <h4 className="font-semibold">{t("nguWhy")}</h4>
              <p>{local(report.reason)}</p>
            </div>
          )}

          {report.fixes.length > 0 && (
            <div className="flex flex-col gap-2">
              <h4 className="font-semibold">{t("nguFixes")}</h4>
              <ul className="flex flex-col gap-2">
                {report.fixes.map((f, i) => (
                  <li key={i}>
                    <p>{local(f.text)}</p>
                    {where(f.where)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {report.case === "rejected" && (
            <div className="flex flex-col gap-2 rounded-xl border border-brand/30 bg-brand-tint px-4 py-3">
              <h4 className="font-semibold">{t("nguNext")}</h4>
              {next && (
                <>
                  <p className="font-medium">{next.path === "scheme" && next.name ? t("nguNextScheme", { name: next.name[language] }) : t("nguNextBank")}</p>
                  <p className="text-sm text-ink-soft">{t("nguFromRules")}</p>
                </>
              )}
              {(next?.words ?? report.nextStep) && <p>{local((next?.words ?? report.nextStep)!)}</p>}
              <Link className={`${buttonClass("primary", "md", false)} self-start`} href="/apply/next-option">
                {t("nguNextLink")}
              </Link>
            </div>
          )}
        </>
      )}

      {open.length > 0 && !working && (
        <div className="flex flex-col gap-3">
          <h4 className="font-semibold">{t("nguQuestions")}</h4>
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
                <textarea name="answer" required maxLength={500} rows={2} className="field mt-1" aria-label={t("nguAnswer")} placeholder={t("nguAnswer")} />
              </label>
              <Button type="submit" variant="secondary" size="md" className="w-auto self-start" busy={busy}>
                {t("nguSend")}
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
              {t("nguAnswered", { answer: q.answer! })}
            </li>
          ))}
        </ul>
      )}

      <ErrorText>{error}</ErrorText>

      <p className="text-sm text-ink-soft">
        {t("nguAiNote")}
        {view.finishedAt && report && <> · {t("nguWritten", { date: date(view.finishedAt) })}</>}
      </p>
    </section>
  );
}
