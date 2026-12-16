"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Fold } from "@/components/app-shell";
import { Badge, Button, Card, ErrorText, Spinner } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, type Text } from "@/lib/api";
import { errorKey } from "@/lib/errors";

/** Words for both readers: English for the helper and bank, and the applicant's own language. */
interface Said {
  en: string;
  local: string;
}

type Verdict = "ready" | "needs_work" | "likely_rejected";
type Severity = "would_reject" | "would_ask" | "minor";
type FixScreen = "answers" | "choose" | "income" | "documents" | "udyam" | "group" | "branch";

/** What GET /applications/:id/team/bank-manager returns. */
export interface BankManagerView {
  agent: "bank_manager";
  status: "none" | "waiting" | "running" | "done" | "failed" | "off" | "sent";
  /** Off because the owner hasn't said yes to AI; they can turn it on in Me. */
  aiOff?: boolean;
  report: {
    verdict: Verdict;
    summary: Said;
    objections: { severity: Severity; about: string[]; why: Said; fix: Said; screen: FixScreen }[];
    strengths: { text: Said; about: string[] }[];
    questions: { question: Said; tip: Said }[];
    cited: Record<string, { section: Text; field: Text | null }>;
  } | null;
  current: boolean;
  waitingForDocuments: boolean;
  waitingForStory: boolean;
  error: string | null;
  finishedAt: string | null;
}

const VERDICT_TONE = { ready: "solid", needs_work: "warn", likely_rejected: "danger" } as const;
const SEVERITY_TONE = { would_reject: "danger", would_ask: "warn", minor: "neutral" } as const;
/** Where the owner fixes each kind of objection. "branch" has no screen: it is brought or explained at the bank. */
const SCREEN_HREF: Record<FixScreen, string | null> = {
  answers: "/apply",
  choose: "/apply/results",
  income: "/apply/income",
  documents: "/apply/documents",
  udyam: "/apply/udyam",
  group: "/group",
  branch: null,
};
/** How often to look again while a review is due or being written. */
const POLL_MS = 4000;

/**
 * The mock bank manager's practice review on the review screen, above the yes: a verdict, what a strict manager would
 * object to (with the file field it is about and where to fix it), what is strong, and questions to practise. It only
 * advises: approving and sending never wait for it. It reloads when the file changes (`digest`) and while working.
 */
export function BankManager({ applicationId, digest }: { applicationId: string; digest: string }) {
  const { t, language } = useLanguage();
  const [view, setView] = useState<BankManagerView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Nothing will start until every document is in: no need to keep looking.
  const working = (view?.status === "waiting" && !view.waitingForDocuments) || view?.status === "running";
  useEffect(() => {
    let live = true;
    const fetchView = () =>
      api<BankManagerView>(`/applications/${applicationId}/team/bank-manager`).then(
        (v) => live && setView(v),
        (e: unknown) => live && setError(t(errorKey(e))),
      );
    if (!working) void fetchView();
    const timer = working ? setInterval(() => void fetchView(), POLL_MS) : undefined;
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [applicationId, digest, working, t]);

  if (!view || view.status === "none" || view.status === "sent") return error ? <ErrorText>{error}</ErrorText> : null;

  async function reviewNow() {
    setBusy(true);
    setError(null);
    try {
      setView(await api<BankManagerView>(`/applications/${applicationId}/team/bank-manager/rerun`, { method: "POST", body: {} }));
    } catch (e) {
      setError(t(errorKey(e)));
    } finally {
      setBusy(false);
    }
  }

  const local = (s: Said) => (language === "en" ? s.en : s.local);
  const date = (d: string) => new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: "medium", timeStyle: "short" }).format(new Date(d));
  const report = view.report;

  /** "The loan › Amount": the file field an objection or strength is about. */
  function about(refs: string[]) {
    const names = refs
      .map((ref) => report?.cited[ref])
      .filter((c) => !!c)
      .map((c) => (c.field ? `${c.section[language]} › ${c.field[language]}` : c.section[language]));
    return names.length ? <span className="text-sm text-ink-soft">{names.join(" · ")}</span> : null;
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{t("bmTitle")}</h2>
          <span className="flex gap-1">
            <Badge tone="neutral">{t("bmPractice")}</Badge>
            <Badge tone="neutral">AI</Badge>
          </span>
        </div>
        <p className="text-ink-soft">{t("bmIntro")}</p>
      </div>

      {view.status === "off" && <p className="text-ink-soft">{t(view.aiOff ? "aiOffCard" : "bmOff")}</p>}

      {view.status === "waiting" && (
        <div className="flex flex-col gap-2" role="status">
          <p className="text-ink-soft">{view.waitingForDocuments ? t("bmWaitingDocuments") : report ? t("bmStale") : view.waitingForStory ? t("bmWaitingStory") : t("bmWaiting")}</p>
          {!view.waitingForStory && !view.waitingForDocuments && (
            <Button variant="secondary" size="md" className="w-auto self-start" busy={busy} onClick={() => void reviewNow()}>
              {t("bmNow")}
            </Button>
          )}
        </div>
      )}

      {view.status === "running" && (
        <p className="flex items-center gap-2 text-ink-soft" role="status">
          <Spinner className="size-4" />
          {report ? t("bmUpdating") : t("bmWorking")}
        </p>
      )}

      {view.status === "failed" && (
        <div className="flex flex-col gap-2">
          <ErrorText>{t("bmFailed")}</ErrorText>
          <Button variant="secondary" size="md" className="w-auto self-start" busy={busy} onClick={() => void reviewNow()}>
            {t("bmRetry")}
          </Button>
        </div>
      )}

      {report && (
        <div className={`flex flex-col gap-4 ${view.current ? "" : "opacity-60"}`}>
          <div className="flex flex-col gap-2">
            <Badge tone={VERDICT_TONE[report.verdict]} className="self-start">
              {t(`bmVerdict.${report.verdict}` as MessageKey)}
            </Badge>
            <p className="font-semibold">{local(report.summary)}</p>
          </div>

          {report.objections.length > 0 && (
            <div className="flex flex-col gap-3">
              <h3 className="font-semibold">{t("bmObjections")}</h3>
              <ul className="flex flex-col gap-4">
                {report.objections.map((o, i) => {
                  const href = SCREEN_HREF[o.screen];
                  return (
                    <li key={i} className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <span className="min-w-0 flex-1">{local(o.why)}</span>
                        <Badge tone={SEVERITY_TONE[o.severity]}>{t(`bmSeverity.${o.severity}` as MessageKey)}</Badge>
                      </div>
                      {about(o.about)}
                      <span>{t("bmFix", { fix: local(o.fix) })}</span>
                      {href ? (
                        <Link href={href} className="self-start font-semibold text-brand underline underline-offset-2">
                          {t(`bmScreen.${o.screen}` as MessageKey)}
                        </Link>
                      ) : (
                        <span className="text-sm text-ink-soft">{t("bmScreen.branch")}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {report.strengths.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="font-semibold">{t("bmStrengths")}</h3>
              <ul className="flex flex-col gap-2">
                {report.strengths.map((s, i) => (
                  <li key={i} className="flex flex-col">
                    <span>✓ {local(s.text)}</span>
                    {about(s.about)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Fold title={t("bmQuestions")} detail={t("bmQuestionsHint")}>
            <ol className="flex list-decimal flex-col gap-3 pl-5">
              {report.questions.map((q, i) => (
                <li key={i}>
                  <span className="font-medium">{local(q.question)}</span>
                  <br />
                  <span className="text-sm text-ink-soft">{t("bmTip", { tip: local(q.tip) })}</span>
                </li>
              ))}
            </ol>
          </Fold>

          {language !== "en" && (
            <Fold title={t("bmEnglish")}>
              <div className="flex flex-col gap-2 text-sm" lang="en">
                <p className="font-semibold">{report.summary.en}</p>
                <ul className="flex list-disc flex-col gap-1 pl-5">
                  {report.objections.map((o, i) => (
                    <li key={i}>
                      {o.why.en} {o.fix.en}
                    </li>
                  ))}
                  {report.strengths.map((s, i) => <li key={`s${i}`}>{s.text.en}</li>)}
                  {report.questions.map((q, i) => <li key={`q${i}`}>{q.question.en}</li>)}
                </ul>
              </div>
            </Fold>
          )}
        </div>
      )}

      <ErrorText>{error}</ErrorText>

      {view.status !== "off" && (
        <p className="text-sm text-ink-soft">
          {t("bmNote")} {t("bmAiNote")}
          {view.finishedAt && report && <> · {t("bmWritten", { date: date(view.finishedAt) })}</>}
        </p>
      )}
    </Card>
  );
}
