"use client";

import { useState } from "react";
import { Button, ErrorText } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { BankTerms } from "@/lib/desk-api";

const fields = ["principal", "annualRate", "deductedFees", "separateFees", "months", "instalment", "finalInstalment"] as const;

export function OfferForm({ busy, onSend }: { busy: boolean; onSend: (terms: BankTerms) => Promise<boolean> }) {
  const { t } = useLanguage();
  const [invalid, setInvalid] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (key: keyof BankTerms) => Number(form.get(key));
    const terms = { principal: value("principal"), annualRate: value("annualRate"), deductedFees: value("deductedFees"),
      separateFees: value("separateFees"), months: value("months"), instalment: value("instalment"),
      finalInstalment: value("finalInstalment"), firstDue: String(form.get("firstDue")) };
    const paid = (terms.months - 1) * Math.round(terms.instalment * 100) + Math.round(terms.finalInstalment * 100);
    const bad = terms.deductedFees >= terms.principal || paid < terms.principal * 100 || (terms.months === 1 && terms.instalment !== terms.finalInstalment);
    setInvalid(bad);
    if (!bad) await onSend(terms);
  }
  return <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
    {fields.map((key) => {
      const count = key === "months" || key === "principal";
      const zero = key === "annualRate" || key === "deductedFees" || key === "separateFees";
      return <label className="grid gap-1 text-sm font-semibold" key={key}>{t(key)}{key !== "annualRate" && key !== "months" && " (₹)"}
        <input className="field" type="number" name={key} min={zero ? 0 : count ? 1 : 0.01} max={key === "annualRate" ? 100 : key === "months" ? 600 : 100000000}
          step={count ? 1 : "0.01"} required />
      </label>;
    })}
    <label className="grid gap-1 text-sm font-semibold">{t("firstDue")}<input type="date" className="field" name="firstDue" required /></label>
    {invalid && <ErrorText>{t("offerInvalid")}</ErrorText>}
    <Button type="submit" className="sm:col-span-2" disabled={busy}>{t("offerPublish")}</Button>
  </form>;
}
