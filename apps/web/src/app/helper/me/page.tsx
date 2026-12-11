"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppShell, ShellMessage, useDesktop } from "@/components/app-shell";
import { LanguageSwitcher } from "@/components/language-switcher";
import { DesktopSettings } from "@/components/settings";
import { Button, Card, ErrorText } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { forgetJourney } from "@/lib/journey";
import { useHelper } from "../use-helper";

/** A helper's Me tab: who is signed in, language and sign out. On a laptop: a settings page. */
export default function HelperMePage() {
  const router = useRouter();
  const { t, ready } = useLanguage();
  const desktop = useDesktop();
  const { me, error: meError } = useHelper();
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      await api("/auth/sign-out", { method: "POST" });
      // A helper may have worked on someone's application: their steps go too.
      forgetJourney();
      router.replace("/");
    } catch (e) {
      setError(errorKey(e));
      setBusy(false);
    }
  }

  if (!ready || !me) {
    return (
      <ShellMessage tab="me" nav="helper">
        {meError && <ErrorText>{t(meError)}</ErrorText>}
      </ShellMessage>
    );
  }

  if (desktop) {
    return (
      <AppShell title={t("tabMe")} tab="me" nav="helper">
        <DesktopSettings
          name={me.user.name}
          detail={me.user.phone && t("meSignedIn", { phone: me.user.phone })}
          rows={[]}
          busy={busy}
          onSignOut={signOut}
          error={<ErrorText>{error && t(error)}</ErrorText>}
        />
      </AppShell>
    );
  }

  return (
    <AppShell title={t("tabMe")} tab="me" nav="helper">
      <div>
        <h2 className="text-2xl font-bold">{me.user.name ?? t("hello")}</h2>
        {me.user.phone && <p className="text-ink-soft">{t("meSignedIn", { phone: me.user.phone })}</p>}
      </div>

      <Card className="flex flex-col gap-3">
        <h3 className="font-semibold">{t("language")}</h3>
        <LanguageSwitcher signedIn />
      </Card>

      <ErrorText>{error && t(error)}</ErrorText>
      <Button variant="secondary" onClick={signOut} disabled={busy}>
        {t("signOut")}
      </Button>
    </AppShell>
  );
}
