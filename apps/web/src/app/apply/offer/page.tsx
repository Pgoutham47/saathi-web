"use client";

import { useEffect, useState } from "react";
import { AppShell, LinkButton, ShellMessage } from "@/components/app-shell";
import { BankOfferTerms } from "@/components/bank-offer-terms";
import { Button, Card, ErrorText } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, ApiError } from "@/lib/api";
import type { ApplicantStatus, BankOffer } from "@/lib/desk-api";
import { errorKey } from "@/lib/errors";
import { useChosenApplication } from "@/lib/use-application";

export default function OfferPage() {
  const { t, language } = useLanguage();
  const { view, error: appError } = useChosenApplication();
  const id = view?.application.id;
  const [status, setStatus] = useState<ApplicantStatus | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [choice, setChoice] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!id) return;
    let active = true;
    api<ApplicantStatus>(`/applications/${id}/status`).then((result) => {
      if (active) setStatus(result);
    }).catch((e) => { if (active) setError(errorKey(e)); });
    return () => { active = false; };
  }, [id]);

  const offer = status?.sent ? status.offer : null;
  async function respond() {
    if (!offer || choice === null || busy) return;
    setBusy(true);
    setError(null);
    try {
      setStatus(await api<ApplicantStatus>(`/applications/${id}/offer/response`, { method: "POST", body: { offerId: offer.id, accept: choice } }));
      setChoice(null);
    } catch (e) {
      setChoice(null);
      setError(e instanceof ApiError && e.status === 409 ? "offerChanged" : errorKey(e));
      await api<ApplicantStatus>(`/applications/${id}/status`).then(setStatus).catch(() => undefined);
    } finally { setBusy(false); }
  }

  if (!status) return <ShellMessage tab="home">{(error || appError) && <ErrorText>{t((error || appError)!)}</ErrorText>}</ShellMessage>;
  if (!status.sent || !offer) return <AppShell title={t("offerTitle")} tab="home" back="/home"><Card>{t("offerNone")}</Card></AppShell>;
  const terms = offer.terms;
  const money = (value: number) => value.toLocaleString(language + "-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return <AppShell title={t("offerTitle")} tab="home" back="/home">
    <Card className="grid gap-5">
      <h2 className="font-semibold">{status.organisation?.name}</h2>
      <div className="grid gap-4 sm:grid-cols-2">{([["netReceived", offer.netReceived], ["instalment", terms.instalment]] as const).map(([key, value]) =>
        <div key={key} className="rounded-xl bg-brand-tint p-4"><p>{t(key)}</p><strong className="text-2xl">{money(value)}</strong></div>)}</div>

    </Card>
    <SlowMonthCard key={offer.id} offer={offer} money={money} />
    <BankOfferTerms offer={offer} />
    <Card className="grid gap-3">
      {status.status === "offer_pending" && status.mayRespond ? choice === null ? <>
        <Button disabled={busy} onClick={() => setChoice(true)}>{t("offerAccept")}</Button>
        <Button disabled={busy} variant="secondary" onClick={() => setChoice(false)}>{t("offerDecline")}</Button>
      </> : <>
        <p>{status.organisation?.name} · {money(terms.principal)} · {t("instalment")} {money(terms.instalment)}</p>
        <Button disabled={busy} onClick={respond}>{t(choice ? "offerConfirmYes" : "offerConfirmNo")}</Button>
        <Button disabled={busy} variant="secondary" onClick={() => setChoice(null)}>{t("cancel")}</Button>
      </> : <p role="status">{t(offer.accepted === null ? "offerHelper" : offer.accepted ? "statusNow.offer_accepted" : "statusNow.offer_declined")}</p>}
      <ErrorText>{error && t(error)}</ErrorText>
      <LinkButton href="/home" variant="secondary">{t("journeyToHome")}</LinkButton>
    </Card>
  </AppShell>;
}

function SlowMonthCard({ offer, money }: { offer: BankOffer; money: (v: number) => string }) {
  const { t, language } = useLanguage();
  const [incoming, setIncoming] = useState("");
  const [outgoing, setOutgoing] = useState("");
  const month = offer.slowMonth;
  const amountsKnown = [incoming, outgoing].every((v) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) <= 100000000);
  const before = month ? month.receipts - month.expenses : amountsKnown ? Number(incoming) - Number(outgoing) : null;
  const left = before === null ? null : (Math.round(before * 100) - Math.round(offer.terms.instalment * 100)) / 100;
  const finalLeft = before === null ? null : (Math.round(before * 100) - Math.round(offer.terms.finalInstalment * 100)) / 100;
  return <Card className="grid gap-3"><h2 className="text-lg font-semibold">{t("slowTitle")}</h2>
    {month ? <>
      <p>{t("slowRecorded", { month: new Intl.DateTimeFormat(language + "-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(month.month + "-01")) })}</p>
      <p>{t("receipts")} · {money(month.receipts)}<br />{t("outgo")} · {money(month.expenses)}</p>
    </> : <>
      <p>{t("slowManual")}</p>
      <div className="grid gap-3 sm:grid-cols-2">{([["receipts", incoming, setIncoming], ["outgo", outgoing, setOutgoing]] as const).map(([key, value, change]) =>
        <label key={key}>{t(key)} (₹)<input className="field" type="number" min="0" step="0.01" inputMode="decimal" value={value} onChange={(e) => change(e.target.value)} /></label>)}</div>
    </>}
    <div aria-live="polite" className={left !== null && left < 0 ? "rounded-xl bg-danger-soft p-4 text-danger-dark" : "rounded-xl bg-paper p-4"}>
      {left === null ? t("slowUnknown") : <><p>{t(left < 0 ? "slowShort" : "slowLeft")}</p><strong className="text-2xl">{money(Math.abs(left))}</strong></>}
      {finalLeft !== null && offer.terms.finalInstalment !== offer.terms.instalment && <p>{t(finalLeft < 0 ? "finalShort" : "finalLeft")} · {money(Math.abs(finalLeft))}</p>}
    </div>
    {offer.terms.separateFees > 0 && <p className="text-sm text-ink-soft">{t("slowUpfront", { fee: money(offer.terms.separateFees) })}</p>}
  </Card>;
}
