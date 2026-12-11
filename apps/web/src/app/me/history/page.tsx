"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell, ShellMessage } from "@/components/app-shell";
import { ErrorText } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, getMe, type HistoryEvent } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { nextScreen } from "@/lib/routing";

/** Everything recorded about the person's account, newest first. */
export default function HistoryPage() {
  const router = useRouter();
  const { t, language, ready } = useLanguage();
  const [events, setEvents] = useState<HistoryEvent[] | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);

  useEffect(() => {
    getMe()
      .then(async (me) => {
        if (!me) return router.replace("/");
        if (nextScreen(me) !== "/home" || me.user.actingBy) return router.replace("/me");
        setEvents((await api<{ events: HistoryEvent[] }>("/me/history")).events);
      })
      .catch((e) => setError(errorKey(e)));
  }, [router]);

  if (!events || !ready) return <ShellMessage tab="me">{error && <ErrorText>{t(error)}</ErrorText>}</ShellMessage>;
  const when = new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: "medium", timeStyle: "short" });

  return (
    <AppShell title={t("meHistory")} back="/me" tab="me">
      {events.length === 0 ? (
        <p className="text-ink-soft">{t("noHistory")}</p>
      ) : (
        <ol className="flex flex-col divide-y divide-line rounded-xl border border-line bg-white px-4">
          {events.map((event) => (
            <li key={event.id} className="flex flex-col py-3">
              <span>{t(`action.${event.action}` as MessageKey)}</span>
              <time dateTime={event.at} className="text-sm text-ink-soft">
                {when.format(new Date(event.at))}
              </time>
            </li>
          ))}
        </ol>
      )}
    </AppShell>
  );
}
