"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell, ShellMessage } from "@/components/app-shell";
import { Button, Card, ErrorText } from "@/components/ui";
import { SpeakButton, useSpeech } from "@/components/voice";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import type { NextOptionView } from "@/lib/agent-api";
import { api, ApiError } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { loadJourney } from "@/lib/journey";
import { useChosenApplication } from "@/lib/use-application";

const REASONS = new Set(["income_too_low", "existing_loans", "credit_history", "documents", "not_eligible", "no_funds", "other"]);

/** After a "no": why, in plain words, and the next option that fits the applicant's answers. */
export default function NextOptionPage() {
  const router = useRouter();
  const { t, language, ready } = useLanguage();
  const { view: application, error: loadError } = useChosenApplication();
  const [next, setNext] = useState<NextOptionView | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const speech = useSpeech(language);
  const id = application?.application.id;

  useEffect(() => {
    if (!id) return;
    api<NextOptionView>(`/applications/${id}/next-option`)
      .then(setNext)
      .catch((e) => (e instanceof ApiError && e.status === 409 ? router.replace("/home") : setError(errorKey(e))));
  }, [id, router]);

  async function start(newEvidence = false) {
    if (!id) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/applications/${id}/next-option/start`, { method: "POST", body: newEvidence ? { newEvidence: true } : revise ? { amount: Number(amount) } : {} });
      // The new application starts at its first open step (income proof or documents).
      router.push((await loadJourney()).next?.href ?? "/home");
    } catch (e) {
      setError(errorKey(e));
      setBusy(false);
    }
  }

  const problem = loadError ?? error;
  if (!ready || !next) return <ShellMessage tab="home">{problem && <ErrorText>{t(problem)}</ErrorText>}</ShellMessage>;

  const why = t(`why.${REASONS.has(next.rejected.reason) ? next.rejected.reason : "other"}` as MessageKey);
  const reason = next.rejected.reason;
  const revise = reason === "income_too_low" || reason === "existing_loans";
  const advice = revise ? "fixIncome" : reason === "documents" ? "fixDocuments" : reason === "credit_history" ? "fixCredit" : reason === "not_eligible" ? "fixEligibility" : reason === "no_funds" ? "fixFunds" : "fixOther";
  const s = next.suggestion;
  const option =
    s?.path === "scheme" && s.name
      ? t("nextOptionScheme", { name: s.name[language], status: t(s.status === "eligible" ? "nextEligible" : "nextMaybe") })
      : s?.path === "bank_loan"
        ? t("nextOptionBank")
        : t("nextOptionNone");

  return (
    <AppShell title={t("nextTitle")} back="/home" tab="home">
      {next.rejected.schemeName && <p className="text-lg">{next.rejected.schemeName[language]}</p>}
      {next.rejected.by && <p className="text-ink-soft">{t("nextBy", { by: next.rejected.by })}</p>}

      <Card>
        <h2 className="font-bold">
          {t("nextWhy")}
          <SpeakButton id="why" text={why} speech={speech} />
        </h2>
        <p className="mt-1">{why}</p>
        {next.rejected.note && (
          <p className="mt-2 text-sm text-ink-soft">
            {t("nextTheirWords")}: “{next.rejected.note}”
          </p>
        )}
      </Card>

      <Card>
        <h2 className="font-bold">
          {t("nextOptionTitle")}
          <SpeakButton id="option" text={s ? t(advice) + " " + option : t(advice)} speech={speech} />
        </h2>
        <p className="mt-1">{t(advice)}</p>
        {s && <p className="mt-1">{option}</p>}
        {s?.benefit && <p className="mt-1 text-sm text-ink-soft">{s.benefit[language]}</p>}
        {revise && <label className="mt-3 block">{t("reviseAmount")}<input className="field" type="number" min="1000" max={(next.previousAmount ?? 0) - 1} value={amount} onChange={(e) => setAmount(e.target.value)} /></label>}
        <Button className="mt-3" disabled={busy || (revise && (!Number.isInteger(Number(amount)) || Number(amount) < 1000 || Number(amount) >= (next.previousAmount ?? 0)))} onClick={() => start()}>
              {s ? t("nextStart") : t("reviewOptions")}
        </Button>
        {revise && <Button variant="secondary" className="mt-2" disabled={busy} onClick={() => start(true)}>{t("newEvidence")}</Button>}
        <p className="mt-2 text-sm text-ink-soft">{t("nextStartHint")}</p>
      </Card>
      <ErrorText>{error && t(error)}</ErrorText>
      <Link href="/apply/results" className="text-brand underline underline-offset-4">
        {t("nextSeeAll")}
      </Link>
    </AppShell>
  );
}
