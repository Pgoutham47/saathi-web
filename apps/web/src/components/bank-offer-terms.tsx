"use client";

import { Card } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import type { BankOffer } from "@/lib/desk-api";

export function BankOfferTerms({ offer }: { offer: BankOffer }) {
  const { language, t } = useLanguage();
  const terms = offer.terms;
  const money = new Intl.NumberFormat(language + "-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const due = new Intl.DateTimeFormat(language + "-IN", { dateStyle: "medium", timeZone: "UTC" });
  const rows: [MessageKey, string][] = [
    ["principal", money.format(terms.principal)],
    ["deductedFees", money.format(terms.deductedFees)],
    ["separateFees", money.format(terms.separateFees)],
    ["annualRate", String(terms.annualRate)],
    ["months", String(terms.months)],
    ["instalment", money.format(terms.instalment)],
    ["firstDue", due.format(new Date(terms.firstDue))],
    ["finalInstalment", money.format(terms.finalInstalment)],
    ["repayments", money.format(offer.repayments)],
    ["totalCost", money.format(offer.totalCost)],
  ];
  return <Card>
    <h2 className="mb-3 text-lg font-semibold">{t("offerTerms")}</h2>
    <dl>{rows.map(([key, value]) => <div key={key} className="flex justify-between gap-4 border-b border-line py-2">
      <dt>{t(key)}</dt><dd className="text-right font-semibold">{value}</dd>
    </div>)}</dl>
  </Card>;
}
