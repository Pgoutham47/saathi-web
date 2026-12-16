"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell, RowLink, ShellMessage, useDesktop } from "@/components/app-shell";
import { DesktopSettings, SETTING_ICONS, type SettingRow } from "@/components/settings";
import { AiChoiceCard } from "@/components/ai-choice";
import { ReportMoneyLink } from "@/components/helper-report";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Button, Card, ErrorText } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, getMe, type Me } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { forgetJourney } from "@/lib/journey";
import { nextScreen } from "@/lib/routing";

/** The Me tab: language, groups, helpers, history, privacy and sign out. Kept off the home screen. On a laptop: a settings page. */
export default function MePage() {
  const router = useRouter();
  const { t, ready } = useLanguage();
  const desktop = useDesktop();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getMe()
      .then((found) => {
        if (!found) return router.replace("/");
        if (nextScreen(found) !== "/home") return router.replace(nextScreen(found));
        setMe(found);
      })
      .catch((e) => setError(errorKey(e)));
  }, [router]);

  async function signOut() {
    setBusy(true);
    try {
      await api("/auth/sign-out", { method: "POST" });
      forgetJourney();
      router.replace("/");
    } catch (e) {
      setError(errorKey(e));
      setBusy(false);
    }
  }

  if (!me || !ready) return <ShellMessage tab="me">{error && <ErrorText>{t(error)}</ErrorText>}</ShellMessage>;
  // While a helper works for this person, the person's own settings stay with the person.
  const own = !me.user.actingBy;

  if (desktop) {
    return (
      <AppShell title={t("tabMe")} tab="me">
        <DesktopSettings
          name={me.user.name}
          detail={me.user.phone && t("meSignedIn", { phone: me.user.phone })}
          rows={own ? SETTINGS : []}
          busy={busy}
          onSignOut={signOut}
          error={<ErrorText>{error && t(error)}</ErrorText>}
        />
        {own && <AiChoiceCard className="mt-6 p-6" />}
      </AppShell>
    );
  }

  return (
    <AppShell title={t("tabMe")} tab="me">
      <div>
        <h2 className="text-2xl font-bold">{me.user.name ?? t("hello")}</h2>
        {me.user.phone && <p className="text-ink-soft">{t("meSignedIn", { phone: me.user.phone })}</p>}
      </div>

      <Card className="flex flex-col gap-3">
        <h3 className="font-semibold">{t("language")}</h3>
        <LanguageSwitcher signedIn />
      </Card>

      {own && <AiChoiceCard />}

      {own && (
        <div className="flex flex-col gap-2">
          <RowLink href="/group" title={t("gHomeGroups")} detail={t("gHomeGroupsBody")} />
          <RowLink href="/helper/mine" title={t("gHomeHelpers")} />
          <RowLink href="/me/history" title={t("meHistory")} />
          <RowLink href="/me/data" title={t("meData")} />
          <ReportMoneyLink />
        </div>
      )}

      <ErrorText>{error && t(error)}</ErrorText>
      <Button variant="secondary" onClick={signOut} disabled={busy}>
        {t("signOut")}
      </Button>
    </AppShell>
  );
}

/** The pages behind Me, as rows of the settings list on a laptop. */
const SETTINGS: SettingRow[] = [
  { href: "/group", title: "gHomeGroups", detail: "gHomeGroupsBody", icon: SETTING_ICONS.group },
  { href: "/helper/mine", title: "gHomeHelpers", icon: SETTING_ICONS.helpers },
  { href: "/me/history", title: "meHistory", icon: SETTING_ICONS.history },
  { href: "/me/data", title: "meData", icon: SETTING_ICONS.privacy },
  { href: "/helper/report", title: "hrAsk", detail: "hrAskDetail", icon: SETTING_ICONS.helpers },
];
