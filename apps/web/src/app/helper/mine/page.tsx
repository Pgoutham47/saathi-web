"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { refusalKey } from "@/components/group-ui";
import { AppShell, ShellMessage } from "@/components/app-shell";
import { ReportMoneyLink } from "@/components/helper-report";
import { Button, Card, EmptyState, ErrorText } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, getMe } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import type { MyHelper } from "@/lib/groups-api";

/** The applicant's own page about helpers: say yes to a request on their own phone, or remove a helper at any time. */
export default function MyHelpersPage() {
  const router = useRouter();
  const { t, language, ready } = useLanguage();
  const [helpers, setHelpers] = useState<MyHelper[] | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getMe()
      .then(async (me) => {
        if (!me) return router.replace("/");
        // Only the person decides who helps them; a helper acting for them is sent back.
        if (me.user.actingBy || me.user.role !== "applicant") return router.replace("/home");
        setHelpers((await api<{ helpers: MyHelper[] }>("/helpers/mine")).helpers);
      })
      .catch((e) => setError(refusalKey(e) ?? errorKey(e)));
  }, [router]);

  async function run(path: string, method: string) {
    setBusy(true);
    setError(null);
    try {
      setHelpers((await api<{ helpers: MyHelper[] }>(path, { method })).helpers);
    } catch (e) {
      setError(refusalKey(e) ?? errorKey(e));
    } finally {
      setBusy(false);
    }
  }

  if (!ready || (helpers === null && !error)) return <ShellMessage tab="me">{null}</ShellMessage>;
  const date = new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: "medium" });

  return (
    <AppShell title={t("gMyHelpersTitle")} back="/me" tab="me">
      <p className="text-ink-soft">{t("gMyHelpersIntro")}</p>
      <ReportMoneyLink />
      <ErrorText>{error && t(error)}</ErrorText>
      {helpers?.length === 0 && <EmptyState title={t("gMyHelpersNone")} icon="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM1 21a8 8 0 0 1 16 0M17 3.5a4 4 0 0 1 0 7M19 14a7 7 0 0 1 4 7" />}
      <ul className="grid gap-3 lg:grid-cols-2 lg:gap-4">
        {helpers?.map((h) => (
          <li key={h.linkId}>
            <Card className={`flex h-full flex-col gap-2 ${h.status === "pending" ? "border-brand" : ""}`}>
              <h2 className="text-lg font-semibold">{h.name ?? "—"}</h2>
              <p className="text-sm text-ink-soft">
                {t(`gHelperKind.${h.kind ?? "other"}`)} · {h.status === "pending" ? t("gAsksToHelp") : t("gHelpsYou", { date: date.format(new Date(h.since)) })}
              </p>
              {h.status === "paused" && <p className="text-sm font-medium text-warn">{t("hrPaused")}</p>}
              {h.status === "pending" && (
                <Button disabled={busy} onClick={() => run(`/helpers/mine/${h.linkId}/approve`, "POST")}>
                  {t("gAllow")}
                </Button>
              )}
              <Button variant="secondary" className="!border-danger !text-danger" disabled={busy} onClick={() => run(`/helpers/mine/${h.linkId}`, "DELETE")}>
                {t("gRemoveHelper")}
              </Button>
            </Card>
          </li>
        ))}
      </ul>
    </AppShell>
  );
}
