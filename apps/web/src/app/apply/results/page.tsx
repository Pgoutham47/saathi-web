"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AnswerInput, loanLine } from "@/components/answer";
import { AppShell, Fold, LinkButton, RowLink, ShellMessage } from "@/components/app-shell";
import { MoneylenderEscape } from "@/components/moneylender-escape";
import { LockedNote } from "@/components/steps";
import { Button, Card, ErrorText, Notice } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, ApiError, getMe, rupees, type ApplicationView, type ResultsView, type SchemeResult } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { useStep } from "@/lib/journey";
import { nextScreen } from "@/lib/routing";

const STATUS_STYLE = {
  eligible: "bg-brand text-white",
  maybe: "bg-note text-warn ring-1 ring-note-line ring-inset",
  not_eligible: "bg-ink/[0.06] text-ink-soft",
} as const;

const MARK = { met: "✓", not_met: "✗", unknown: "?" } as const;
const MARK_STYLE = { met: "text-brand", not_met: "text-danger", unknown: "text-warn" } as const;

/** Every scheme, with its reasons and official sources; the applicant chooses one, or a plain bank loan. */
export default function ResultsPage() {
  const router = useRouter();
  const { t, language, ready } = useLanguage();
  const [results, setResults] = useState<ResultsView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  // Choosing is step 2. Once the file is sent the results can still be read, but the choice can't change.
  const { journey, reload } = useStep("choose", { afterSending: true });
  // The scheme open on its own screen (a scheme id, or the bank loan); null shows the list.
  const [open, setOpen] = useState<string | null>(null);
  const show = (key: string | null) => {
    setOpen(key);
    window.scrollTo(0, 0);
  };

  const load = useCallback(async () => {
    const { current } = await api<{ current: ApplicationView | null }>("/applications/current");
    if (!current) return router.replace("/home");
    try {
      setResults(await api<ResultsView>(`/applications/${current.application.id}/results`));
    } catch (e) {
      // Questions still to answer: back to the conversation.
      if (e instanceof ApiError && e.status === 409) return router.replace("/apply");
      throw e;
    }
  }, [router]);

  useEffect(() => {
    getMe()
      .then((me) => {
        if (!me) return router.replace("/");
        if (nextScreen(me) !== "/home") return router.replace(nextScreen(me));
        return load();
      })
      .catch((e) => setError(errorKey(e)));
  }, [router, load]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await load();
      await reload();
    } catch (e) {
      setError(errorKey(e));
    } finally {
      setBusy(false);
    }
  }

  if (!results || !ready || !journey) return <ShellMessage tab="home">{error && <ErrorText>{t(error)}</ErrorText>}</ShellMessage>;

  const id = results.application.id;
  const choice = results.application.choice;
  const locked = journey.sent;
  const progress = { n: 2, total: journey.steps.length };
  // Choosing goes straight on to the next step.
  const choose = (path: "scheme" | "bank_loan", schemeId?: string) =>
    run(async () => {
      await api(`/applications/${id}/choice`, { method: "POST", body: { path, schemeId } });
      router.push("/apply/income");
    });
  const answer = (fact: string, value: string | number) =>
    run(() => api(`/applications/${id}/answer`, { method: "POST", body: { fact, value } }));
  const isChosen = (key: string) => (key === BANK_LOAN ? choice?.path === "bank_loan" : choice?.path === "scheme" && choice.schemeId === key);

  const possible = results.schemes.filter((s) => s.status !== "not_eligible");
  const others = results.schemes.filter((s) => s.status === "not_eligible");

  // One scheme (or the bank loan) on its own screen: reasons and sources, and "Choose this" at the bottom.
  if (open) {
    const scheme = results.schemes.find((s) => s.schemeId === open);
    const chosen = isChosen(open);
    const canChoose = !locked && (open === BANK_LOAN || scheme?.status !== "not_eligible");
    return (
      <AppShell
        title={scheme ? scheme.name[language] : t("bankLoanTitle")}
        back={() => setOpen(null)}
        tab="home"
        progress={progress}
        action={
          canChoose &&
          (chosen ? (
            <LinkButton href="/apply/income">
              {t("journeyNext")}: {t("journey.income")}
            </LinkButton>
          ) : (
            <Button disabled={busy} onClick={() => (open === BANK_LOAN ? choose("bank_loan") : choose("scheme", open))}>
              {t("chooseThis")}
            </Button>
          ))
        }
      >
        <ErrorText>{error && t(error)}</ErrorText>
        {chosen && (
          <Notice tone="success" role="status">
            <p className="font-semibold text-brand">{t("chosenLabel")}</p>
          </Notice>
        )}
        {scheme ? (
          <SchemeCard scheme={scheme} open busy={busy} chosen={chosen} onAnswer={answer} />
        ) : (
          <Card>
            <p>{t("bankLoanBody")}</p>
          </Card>
        )}
      </AppShell>
    );
  }

  return (
    <AppShell
      title={t("journey.choose")}
      back="/home"
      tab="home"
      progress={progress}
      action={
        choice &&
        !locked && (
          <LinkButton href="/apply/income">
            {t("journeyNext")}: {t("journey.income")}
          </LinkButton>
        )
      }
    >
      <p className="text-ink-soft">{locked ? t("resultsIntro") : t("chooseHint")}</p>
      <ErrorText>{error && t(error)}</ErrorText>
      {locked && <LockedNote />}
      {results.deadline && <Notice><p>{t("fundingTiming", { date: new Intl.DateTimeFormat(language + "-IN", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(results.deadline)) })}</p></Notice>}

      <div className="grid gap-2 lg:grid-cols-2 lg:gap-3">
        {possible.map((scheme) => (
          <RowLink
            key={scheme.schemeId}
            onClick={() => show(scheme.schemeId)}
            title={`${isChosen(scheme.schemeId) ? "✓ " : ""}${scheme.name[language]}`}
            detail={<span>{scheme.benefit[language]} · {t(`window.${scheme.window.state}` as MessageKey)}
              {results.deadline && scheme.window.opens && scheme.window.opens > results.deadline && <> · {t("tooLate")}</>}
              {!scheme.amountFits && scheme.maxLoan && <> · {t("amountAbove", { amount: rupees(scheme.maxLoan) })}</>}
            </span>}
            badge={<StatusPill scheme={scheme} />}
          />
        ))}
        <RowLink onClick={() => show(BANK_LOAN)} title={`${isChosen(BANK_LOAN) ? "✓ " : ""}${t("bankLoanTitle")}`} detail={<span className="line-clamp-2">{t("bankLoanBody")}</span>} />
      </div>

      {results.loans.length > 0 && (
        <Fold title={t("chooseCurrentLoans")} detail={results.loans[0].saving > 0 ? t("saving", { saving: rupees(results.loans[0].saving) }) : undefined}>
          <ul className="flex flex-col gap-3">
            {results.loans.map((loan) => (
              <li key={loan.id} className="flex flex-col gap-1">
                <span className="font-medium">{loanLine(loan, t)}</span>
                <span>{t("loanCost", { cost: rupees(loan.yearlyCost), rate: String(loan.yearlyRatePercent) })}</span>
                <span>{t("bankCompare", { bank: String(loan.bankExamplePercent), bankCost: rupees(loan.bankExampleCost) })}</span>
                {loan.saving > 0 && <strong className="text-brand">{t("saving", { saving: rupees(loan.saving) })}</strong>}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-ink-soft">{t("bankExample", { bank: String(results.loans[0].bankExamplePercent) })}</p>
        </Fold>
      )}

      {results.loans.length > 0 && <MoneylenderEscape applicationId={id} version={`${results.loans.map((l) => l.id).join()}|${choice?.path}|${choice?.schemeId}`} />}

      {others.length > 0 && (
        <Fold title={t("chooseOthers", { count: String(others.length) })}>
          <div className="grid gap-2 lg:grid-cols-2 lg:gap-3">
            {others.map((scheme) => (
              <RowLink
                key={scheme.schemeId}
                onClick={() => show(scheme.schemeId)}
                title={scheme.name[language]}
                detail={<span className="line-clamp-2">{scheme.conditions.find((c) => c.result === "not_met")?.failReason[language]}</span>}
              />
            ))}
          </div>
        </Fold>
      )}
    </AppShell>
  );
}

const BANK_LOAN = "bank_loan";

/** The scheme's result in words; a "maybe" says how many answers would settle it. */
function useStatusLabel() {
  const { t } = useLanguage();
  return (scheme: Pick<SchemeResult, "status" | "questions">) => {
    const needed = scheme.questions.length;
    if (scheme.status === "maybe" && needed > 1) return t("status.maybeMany", { n: String(needed) });
    return t(`status.${scheme.status}` as MessageKey);
  };
}

function StatusPill({ scheme }: { scheme: SchemeResult }) {
  const label = useStatusLabel();
  return <span className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${STATUS_STYLE[scheme.status]}`}>{label(scheme)}</span>;
}

function SchemeCard({
  scheme,
  open: startOpen,
  busy,
  chosen,
  onChoose,
  onAnswer,
}: {
  scheme: SchemeResult;
  open: boolean;
  busy: boolean;
  chosen: boolean;
  onChoose?: () => void;
  onAnswer: (fact: string, value: string | number) => void;
}) {
  const { t, language } = useLanguage();
  const statusLabel = useStatusLabel();
  const [open, setOpen] = useState(startOpen);
  const date = (iso: string) => new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: "medium" }).format(new Date(iso));
  const failed = scheme.conditions.filter((c) => c.result === "not_met");

  return (
    <Card className={chosen ? "border-brand/50 ring-2 ring-brand/10" : ""}>
      <div className="flex flex-col gap-2">
        <span className={`self-start rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${STATUS_STYLE[scheme.status]}`}>
          {statusLabel(scheme)}
        </span>
        <h3 className="text-xl font-bold tracking-tight">{scheme.name[language]}</h3>
        <p className="text-sm text-ink-soft">
          {t(`level.${scheme.level}` as MessageKey)} · {scheme.runBy[language]}
        </p>
      </div>

      {/* Not eligible: the reason first, in one line. */}
      {scheme.status === "not_eligible" && failed.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1">
          {failed.map((c) => (
            <li key={c.id} className="text-danger-dark">
              ✗ {c.failReason[language]}
            </li>
          ))}
        </ul>
      )}

      {scheme.status !== "not_eligible" && (
        <>
          <div className="mt-4 rounded-xl border border-brand/15 bg-brand-tint px-4 py-3">
            <p className="text-xs font-semibold tracking-wide text-brand uppercase">{t("benefit")}</p>
            <p className="mt-0.5 font-medium">{scheme.benefit[language]}</p>
          </div>
          {!scheme.amountFits && scheme.maxLoan && <p className="mt-2 text-warn">{t("amountAbove", { amount: rupees(scheme.maxLoan) })}</p>}
          <WindowBadge scheme={scheme} />
        </>
      )}

      {scheme.status === "maybe" && scheme.questions.length > 0 && (
        <div className="mt-4 flex flex-col gap-2 rounded-xl border border-note-line bg-note p-4">
          <h4 className="font-semibold">{t("settleTitle")}</h4>
          <p>{scheme.questions[0].question[language]}</p>
          <AnswerInput key={scheme.questions[0].key} question={scheme.questions[0]} busy={busy} onAnswer={(value) => onAnswer(scheme.questions[0].key, value)} />
        </div>
      )}

      <Button variant="link" className="mt-3 self-start" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? t("showLess") : t("showMore")}
      </Button>

      {open && (
        <div className="mt-2 flex flex-col gap-4">
          <div>
            <h4 className="font-semibold">{t("reasons")}</h4>
            <ul className="mt-2 flex flex-col gap-3">
              {scheme.conditions.map((c) => (
                <li key={c.id} className="flex gap-2">
                  <span aria-hidden className={`text-lg font-bold ${MARK_STYLE[c.result]}`}>
                    {MARK[c.result]}
                  </span>
                  <div className="flex flex-col gap-1">
                    <span>{c.result === "not_met" ? c.failReason[language] : c.label[language]}</span>
                    <blockquote className="border-l-4 border-line pl-3 text-sm text-ink-soft">
                      “{c.source.quote}”{" "}
                      <a href={c.source.url} target="_blank" rel="noopener noreferrer" className="text-brand underline underline-offset-2">
                        {t("officialSource")}
                        {c.source.page ? `, ${t("sourcePage", { page: c.source.page })}` : ""}
                      </a>
                    </blockquote>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {scheme.status !== "not_eligible" && (
            <>
              <div>
                <h4 className="font-semibold">{t("documents")}</h4>
                <ul className="mt-1 list-disc pl-5">
                  {scheme.documents.map((d) => (
                    <li key={d.en}>{d[language]}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="font-semibold">{t("howToApply")}</h4>
                <p className="mt-1">{scheme.howToApply[language]}</p>
                {scheme.applyUrl && (
                  <a href={scheme.applyUrl} target="_blank" rel="noopener noreferrer" className="text-brand underline underline-offset-2">
                    {t("applyOnline")}
                  </a>
                )}
              </div>
            </>
          )}

          <div>
            <h4 className="font-semibold">{t("sources")}</h4>
            <ul className="mt-1 flex flex-col gap-1 text-sm">
              {scheme.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-brand underline underline-offset-2">
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-ink-soft">{t("rulesChecked", { date: date(scheme.lastChecked) })}</p>
          </div>
        </div>
      )}

      {onChoose && scheme.status !== "not_eligible" && (
        <Button className="mt-4" disabled={busy || chosen} onClick={onChoose}>
          {chosen ? `✓ ${scheme.name[language]}` : t("chooseScheme")}
        </Button>
      )}
    </Card>
  );
}

function WindowBadge({ scheme }: { scheme: SchemeResult }) {
  const { t, language } = useLanguage();
  const { state, opens, note } = scheme.window;
  const style = state === "open" ? "text-brand" : "text-warn";
  return (
    <div className="mt-2">
      <p className={`font-semibold ${style}`}>
        {state === "open" ? "● " : "◐ "}
        {t(`window.${state}` as MessageKey)}
        {opens ? ` · ${t("opensOn", { date: new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: "medium" }).format(new Date(opens)) })}` : ""}
      </p>
      {note && state !== "open" && <p className="text-sm text-ink-soft">{note[language]}</p>}
    </div>
  );
}
