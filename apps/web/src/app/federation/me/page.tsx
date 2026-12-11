"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppShell, RowLink, ShellMessage, useDesktop } from "@/components/app-shell";
import { LanguageSwitcher } from "@/components/language-switcher";
import { DesktopSettings, SETTING_ICONS } from "@/components/settings";
import { Button, Card, ErrorText } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { useFederation } from "../use-federation";

/** A federation's Me tab: who is signed in, language and sign out (and, for an admin, the way back to the staff page). On a laptop: a settings page. */
export default function FederationMePage() {
  const router = useRouter();
  const { t, ready } = useLanguage();
  const desktop = useDesktop();
  const { me, overview, isAdmin, error: loadError } = useFederation();
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      await api("/auth/sign-out", { method: "POST" });
      router.replace("/staff");
    } catch (e) {
      setError(errorKey(e));
      setBusy(false);
    }
  }

  if (!ready || !me) {
    return (
      <ShellMessage tab="me" nav="federation">
        {loadError && <ErrorText>{t(loadError)}</ErrorText>}
      </ShellMessage>
    );
  }

  // The role, and the federation's name when it isn't the person's own.
  const who = [t(`role.${me.user.role}` as MessageKey), overview?.federation.name !== me.user.name ? overview?.federation.name : null].filter(Boolean).join(" · ");

  if (desktop) {
    return (
      <AppShell title={t("tabMe")} tab="me" nav="federation">
        <DesktopSettings
          name={me.user.name}
          detail={who}
          rows={isAdmin ? [{ href: "/staff", title: "staffHome", icon: SETTING_ICONS.staff }] : []}
          busy={busy}
          onSignOut={signOut}
          error={<ErrorText>{error && t(error)}</ErrorText>}
        />
      </AppShell>
    );
  }

  return (
    <AppShell title={t("tabMe")} tab="me" nav="federation">
      <div>
        <h2 className="text-2xl font-bold">{me.user.name ?? t("hello")}</h2>
        <p className="text-ink-soft">{who}</p>
      </div>

      <Card className="flex flex-col gap-3">
        <h3 className="font-semibold">{t("language")}</h3>
        <LanguageSwitcher signedIn />
      </Card>

      {isAdmin && <RowLink href="/staff" title={t("staffHome")} />}

      <ErrorText>{error && t(error)}</ErrorText>
      <Button variant="secondary" onClick={signOut} disabled={busy}>
        {t("signOut")}
      </Button>
    </AppShell>
  );
}
