"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell, LinkButton, ShellMessage } from "@/components/app-shell";
import { ChoiceCards, Field, FieldSet } from "@/components/controls";
import { Button, ErrorText, Notice } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, getMe } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import type { HelperKind } from "@/lib/groups-api";

interface Option {
  linkId: string;
  name: string | null;
  kind: HelperKind | null;
}

const OTHER = "other";

/**
 * "Did a helper ask you for money? Tell us." Saathi is free for owners and pays the helper. The owner picks the helper
 * (or someone else), the amount if known and a short note. Only the owner, on their own phone: never a helper acting.
 */
export default function ReportHelperPage() {
  const router = useRouter();
  const { t, ready } = useLanguage();
  const [options, setOptions] = useState<Option[] | null>(null);
  const [who, setWho] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getMe()
      .then(async (me) => {
        if (!me) return router.replace("/");
        if (me.user.actingBy || me.user.role !== "applicant") return router.replace("/home");
        setOptions((await api<{ helpers: Option[] }>("/helpers/reports/options")).helpers);
      })
      .catch((e) => setError(errorKey(e)));
  }, [router]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!who) return;
    setBusy(true);
    setError(null);
    try {
      const rupees = Number(amount.replace(/[^0-9]/g, ""));
      await api("/helpers/reports", { method: "POST", body: { linkId: who === OTHER ? null : who, amount: rupees > 0 ? rupees : null, note: note.trim() || null } });
      setSent(true);
    } catch (err) {
      setError(errorKey(err));
    } finally {
      setBusy(false);
    }
  }

  if (!ready || (options === null && !error)) return <ShellMessage tab="me">{null}</ShellMessage>;

  if (sent) {
    return (
      <AppShell title={t("hrTitle")} back="/helper/mine" tab="me">
        <Notice tone="success" role="status" title={t("hrSentTitle")}>
          <p>{t("hrSentBody")}</p>
        </Notice>
        <LinkButton href="/helper/mine" variant="secondary">
          {t("hrBack")}
        </LinkButton>
      </AppShell>
    );
  }

  return (
    <AppShell title={t("hrTitle")} back="/helper/mine" tab="me">
      <Notice tone="warn">
        <p className="font-semibold">{t("hrFree")}</p>
        <p>{t("hrSafe")}</p>
      </Notice>
      <form onSubmit={send} className="flex flex-col gap-5">
        <FieldSet legend={t("hrWho")}>
          <ChoiceCards
            name="who"
            value={who}
            onChange={setWho}
            options={[
              ...(options ?? []).map((o) => ({ value: o.linkId, label: o.name ?? t(`gHelperKind.${o.kind ?? "other"}`), hint: o.name ? t(`gHelperKind.${o.kind ?? "other"}`) : undefined })),
              { value: OTHER, label: t("hrSomeoneElse") },
            ]}
          />
        </FieldSet>
        <Field label={t("hrAmount")} hint={t("hrAmountHint")} optional={t("hrOptional")}>
          <input inputMode="numeric" maxLength={9} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ""))} className="field text-lg" />
        </Field>
        <Field label={t("hrNote")} hint={t("hrNoteHint")} optional={t("hrOptional")}>
          <textarea rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className="field resize-y py-3" />
        </Field>
        <ErrorText>{error && t(error)}</ErrorText>
        <Button type="submit" busy={busy} disabled={!who}>
          {t("hrSend")}
        </Button>
      </form>
    </AppShell>
  );
}
