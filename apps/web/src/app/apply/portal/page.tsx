"use client";

import { useEffect, useState } from "react";
import { AppShell, ShellMessage } from "@/components/app-shell";
import { Button, Card, ErrorText } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api } from "@/lib/api";
import type { PortalView } from "@/lib/documents-api";
import { errorKey } from "@/lib/errors";
import { useChosenApplication } from "@/lib/use-application";

/** Steps for applying on JanSamarth, the PMEGP portal or the scheme's site, with the same details to copy. */
export default function PortalPage() {
  const { t, language, ready } = useLanguage();
  const { view: application, error: loadError } = useChosenApplication();
  const [portal, setPortal] = useState<PortalView | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const id = application?.application.id;

  useEffect(() => {
    if (!id) return;
    api<PortalView>(`/applications/${id}/portal`)
      .then(setPortal)
      .catch((e) => setError(errorKey(e)));
  }, [id]);

  if (!ready || !portal) {
    const shown = loadError ?? error;
    return <ShellMessage tab="home">{shown && <ErrorText>{t(shown)}</ErrorText>}</ShellMessage>;
  }

  async function copy(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
    } catch {
      // Copying can be blocked; the value is on screen to type.
    }
  }

  return (
    <AppShell title={t(`portal.${portal.portal}` as MessageKey)} back="/apply/send" tab="home">
      <div>
        <p className="mt-1 text-ink-soft">{t("portalIntro")}</p>
      </div>
      {!portal.approved && <p className="rounded-xl border border-note-line bg-note px-4 py-3">{t("portalNotApproved")}</p>}

      <Card>
        <ol className="list-decimal pl-5">
          {portal.steps.map((s) => (
            <li key={s.en} className="mb-2">
              {s[language]}
            </li>
          ))}
        </ol>
        <a
          href={portal.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex min-h-12 items-center justify-center rounded-xl border-2 border-brand px-5 py-3 text-lg font-semibold text-brand"
        >
          {t("portalOpen")} ↗
        </a>
      </Card>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("portalDetailsTitle")}</h2>
        {portal.details.map((section) => (
          <Card key={section.id}>
            <h3 className="font-semibold">{section.title[language]}</h3>
            <dl className="mt-2 flex flex-col gap-2">
              {section.fields.map((f, i) => {
                const key = `${section.id}-${i}`;
                return (
                  <div key={key} className="flex items-start justify-between gap-3">
                    <div className="flex flex-col">
                      <dt className="text-sm text-ink-soft">{f.label[language]}</dt>
                      <dd>{f.value[language]}</dd>
                    </div>
                    <Button variant="link" onClick={() => copy(key, f.value[language])}>
                      {copied === key ? t("portalCopied") : t("portalCopy")}
                    </Button>
                  </div>
                );
              })}
            </dl>
          </Card>
        ))}
      </section>

    </AppShell>
  );
}
