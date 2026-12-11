"use client";

import Link from "next/link";
import { useState } from "react";
import { Field, Segmented, Select } from "@/components/controls";
import { Button } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { rupees, type ExistingLoan, type LenderType, type QuestionView } from "@/lib/api";

const LENDERS: LenderType[] = ["moneylender", "shg", "bank", "mfi", "family_friends", "other"];

const input = "field text-lg";

/** A quick-reply button: as wide as its words, so several fit in a row and the conversation stays in view. */
export const CHIP =
  "min-h-11 grow rounded-full border-[1.5px] border-brand/60 bg-white px-4 py-2 text-base font-semibold text-brand shadow-card transition-[background-color,border-color,transform] hover:border-brand hover:bg-brand-tint active:scale-[0.97] disabled:opacity-50";

/** The answer widget for one question: buttons for choices, a box for numbers and text, a small form for loans. */
export function AnswerInput({
  question,
  busy,
  onAnswer,
  loans = [],
  onAddLoan,
  onRemoveLoan,
}: {
  question: QuestionView;
  busy: boolean;
  onAnswer: (value: string | number) => void;
  loans?: ExistingLoan[];
  onAddLoan?: (loan: { lenderType: LenderType; amount: number; ratePercent: number; ratePeriod: "month" | "year" }) => void;
  onRemoveLoan?: (id: string) => void;
}) {
  const { t, language } = useLanguage();
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState(false);

  if (question.key === "loan_amount") return <CashGap busy={busy} onAnswer={onAnswer} />;
  if (question.key === "funding_deadline") return (
    <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); onAnswer(text); }}>
      <input className={input} type="date" required value={text} onChange={(event) => setText(event.target.value)} aria-label={question.question[language]} />
      <Button type="submit" disabled={busy || !text}>{t("send")}</Button>
    </form>
  );

  // A long list (the 32 districts) is a dropdown; a short one is a column of buttons.
  if (question.options && question.options.length > 8) {
    const options = question.options;
    return (
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (text) onAnswer(text);
        }}
      >
        {/* Nothing is picked for them: a tap on Send must not record the first name in the list. */}
        <div className="min-w-0 flex-1">
          <Select
            value={text}
            onChange={setText}
            disabled={busy}
            aria-label={question.question[language]}
            title={question.question[language]}
            placeholder={t("chooseOne")}
            className="text-lg"
            options={options.map((option) => ({ value: option.value, label: option.label[language] }))}
          />
        </div>
        <Button type="submit" disabled={busy || !text} size="md" className="!w-auto shrink-0 !min-h-12 px-5">
          {t("send")}
        </Button>
      </form>
    );
  }

  if (question.options) {
    return (
      <div className="flex flex-wrap gap-2" role="group" aria-label={question.question[language]}>
        {question.options.map((option) => (
          <button key={option.value} type="button" className={CHIP} disabled={busy} onClick={() => onAnswer(option.value)}>
            {option.label[language]}
          </button>
        ))}
      </div>
    );
  }

  if (question.kind === "loans") {
    return <LoansInput loans={loans} busy={busy} onAdd={onAddLoan} onRemove={onRemoveLoan} onDone={() => onAnswer("done")} />;
  }

  const numeric = question.kind === "number";
  function submit(event: React.FormEvent) {
    event.preventDefault();
    const value = numeric ? Number(text.replace(/[,\s₹]/g, "")) : text.trim();
    if (numeric ? !Number.isFinite(value) || text.trim() === "" : !value) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setText("");
    onAnswer(value);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      {question.hint && <p className="text-sm text-ink-soft">{question.hint[language]}</p>}
      <div className="flex gap-2">
        {numeric ? (
          <input
            inputMode="numeric"
            aria-label={question.question[language]}
            placeholder={question.unit === "rupees" ? "₹" : ""}
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={busy}
            className={input}
          />
        ) : (
          <textarea
            rows={2}
            aria-label={question.question[language]}
            placeholder={t("typeAnswer")}
            value={text}
            maxLength={500}
            onChange={(e) => setText(e.target.value)}
            disabled={busy}
            className={`${input} py-2`}
          />
        )}
        <Button type="submit" disabled={busy} size="md" className="!w-auto shrink-0 self-end !min-h-12 px-5">
          {t("send")}
        </Button>
      </div>
      {invalid && (
        <p role="alert" className="text-danger">
          {t(numeric ? "notNumber" : "badAnswer")}
        </p>
      )}
    </form>
  );
}

export function loanLine(loan: ExistingLoan, t: (key: MessageKey, values?: Record<string, string>) => string) {
  return t("loanLine", {
    lender: t(`lender.${loan.lenderType}` as MessageKey),
    amount: rupees(loan.amount),
    rate: String(loan.rateBasisPoints / 100),
    period: t(loan.ratePeriod === "month" ? "perMonth" : "perYear"),
  });
}

function LoansInput({
  loans,
  busy,
  onAdd,
  onRemove,
  onDone,
}: {
  loans: ExistingLoan[];
  busy: boolean;
  onAdd?: (loan: { lenderType: LenderType; amount: number; ratePercent: number; ratePeriod: "month" | "year" }) => void;
  onRemove?: (id: string) => void;
  onDone: () => void;
}) {
  const { t } = useLanguage();
  const [lenderType, setLenderType] = useState<LenderType>("moneylender");
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState("");
  const [ratePeriod, setRatePeriod] = useState<"month" | "year">("month");
  const [invalid, setInvalid] = useState(false);

  function add(event: React.FormEvent) {
    event.preventDefault();
    const a = Number(amount.replace(/[,\s₹]/g, ""));
    const r = Number(rate);
    if (!(a > 0) || !Number.isFinite(r) || r < 0 || r > 100) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onAdd?.({ lenderType, amount: Math.round(a), ratePercent: r, ratePeriod });
    setAmount("");
    setRate("");
  }

  return (
    <div className="flex flex-col gap-3">
      {loans.length > 0 && (
        <ul className="flex flex-col gap-2">
          {loans.map((loan) => (
            <li key={loan.id} className="flex items-center justify-between gap-2 rounded-xl border border-brand/15 bg-brand-tint px-3.5 py-2.5">
              <span>{loanLine(loan, t)}</span>
              <Button variant="link" disabled={busy} onClick={() => onRemove?.(loan.id)}>
                {t("removeLoan")}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 shadow-card">
        <Field label={t("loanFrom")}>
          <Select
            value={lenderType}
            onChange={(v) => setLenderType(v as LenderType)}
            title={t("loanFrom")}
            options={LENDERS.map((l) => ({ value: l, label: t(`lender.${l}` as MessageKey) }))}
          />
        </Field>
        <Field label={t("loanAmount")}>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-soft">₹</span>
            <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className="field pl-8" />
          </div>
        </Field>
        <div className="flex flex-col gap-1.5">
          <Field label={t("loanRate")}>
            <div className="relative">
              <input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} className="field pr-9" />
              <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-ink-soft">%</span>
            </div>
          </Field>
          <Segmented
            label={t("loanRate")}
            value={ratePeriod}
            onChange={setRatePeriod}
            options={[
              { value: "month", label: t("perMonth") },
              { value: "year", label: t("perYear") },
            ]}
          />
        </div>
        {invalid && (
          <p role="alert" className="text-danger">
            {t("badAnswer")}
          </p>
        )}
        <Button type="submit" variant="secondary" size="md" disabled={busy}>
          {t("addLoan")}
        </Button>
      </form>
      <Button disabled={busy} onClick={onDone}>
        {loans.length ? t("loansDone") : t("noLoans")}
      </Button>
    </div>
  );
}

function CashGap({ busy, onAnswer }: { busy: boolean; onAnswer: (value: number) => void }) {
  const { t } = useLanguage();
  const [cost, setCost] = useState("");
  const [available, setAvailable] = useState("0");
  const valid = cost !== "" && available !== "" && [cost, available].every((v) => /^\d+$/.test(v) && Number(v) <= 100_000_000);
  const gap = Math.max(0, Number(cost) - Number(available));
  const canApply = valid && gap >= 1000;
  return (
    <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); if (canApply) onAnswer(gap); }}>
      <label>{t("purchaseCost")}<input className="field" type="number" inputMode="numeric" required min="1" max="100000000" value={cost} onChange={(e) => setCost(e.target.value)} /></label>
      <label>{t("cashAvailable")}<input className="field" type="number" inputMode="numeric" required min="0" max="100000000" value={available} onChange={(e) => setAvailable(e.target.value)} /></label>
      {valid && <p aria-live="polite">{t("cashGap", { amount: rupees(gap) })}</p>}
      {valid && !canApply ? <><p>{t(gap === 0 ? "covered" : "gapBelowMinimum")}</p><Link href="/home" className="text-brand underline">{t("journeyToHome")}</Link></> :
        <Button type="submit" disabled={busy || !canApply}>{canApply ? t("useGap", { amount: rupees(gap) }) : t("continue")}</Button>}
    </form>
  );
}
