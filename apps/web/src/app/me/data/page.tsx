"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell, RowLink, ShellMessage } from "@/components/app-shell";
import { Brand, Button, ErrorText, Screen } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, getMe } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { nextScreen } from "@/lib/routing";

type Confirming = "withdraw" | "delete" | null;

/** Privacy: read the notice, withdraw agreement, delete my data. Each asks once more before it acts. */
export default function MyDataPage() {
  const router = useRouter();
  const { t, ready } = useLanguage();
  const [loaded, setLoaded] = useState(false);
  const [confirming, setConfirming] = useState<Confirming>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleted, setDeleted] = useState(false);

  useEffect(() => {
    getMe()
      .then((me) => {
        if (!me) return router.replace("/");
        if (nextScreen(me) !== "/home" || me.user.actingBy) return router.replace("/me");
        setLoaded(true);
      })
      .catch((e) => setError(errorKey(e)));
  }, [router]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(errorKey(e));
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  }

  const withdraw = () =>
    run(async () => {
      await api("/consent/withdraw", { method: "POST" });
      router.replace("/notice");
    });

  const deleteData = () =>
    run(async () => {
      await api("/me", { method: "DELETE" });
      setDeleted(true);
    });

  if (deleted) {
    return (
      <Screen>
        <Brand />
        <p role="status" className="rounded-xl border border-brand/15 bg-brand-tint p-5 text-lg">
          {t("deleted")}
        </p>
        <Link href="/" className="text-brand underline underline-offset-4">
          {t("continue")}
        </Link>
      </Screen>
    );
  }

  if (!loaded || !ready) return <ShellMessage tab="me">{error && <ErrorText>{t(error)}</ErrorText>}</ShellMessage>;

  return (
    <AppShell title={t("meData")} back="/me" tab="me">
      <RowLink href="/notice" title={t("meNotice")} />

      {confirming === "withdraw" ? (
        <div role="alertdialog" aria-labelledby="withdraw-q" className="flex flex-col gap-3 rounded-xl border border-note-line bg-note p-4">
          <p id="withdraw-q">{t("withdrawConfirm")}</p>
          <Button variant="danger" onClick={withdraw} disabled={busy}>
            {t("withdrawYes")}
          </Button>
          <Button variant="secondary" onClick={() => setConfirming(null)}>
            {t("cancel")}
          </Button>
        </div>
      ) : (
        <Button variant="secondary" onClick={() => setConfirming("withdraw")}>
          {t("withdraw")}
        </Button>
      )}

      {confirming === "delete" ? (
        <div role="alertdialog" aria-labelledby="delete-q" className="flex flex-col gap-3 rounded-xl bg-danger-soft p-4">
          <p id="delete-q">{t("deleteConfirm")}</p>
          <Button variant="danger" onClick={deleteData} disabled={busy}>
            {t("deleteYes")}
          </Button>
          <Button variant="secondary" onClick={() => setConfirming(null)}>
            {t("cancel")}
          </Button>
        </div>
      ) : (
        <Button variant="secondary" className="!border-danger !text-danger" onClick={() => setConfirming("delete")}>
          {t("deleteData")}
        </Button>
      )}

      <ErrorText>{error && t(error)}</ErrorText>
    </AppShell>
  );
}
