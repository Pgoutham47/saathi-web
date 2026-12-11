"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AppShell, ShellMessage } from "@/components/app-shell";
import { Button, Card, ErrorText } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api } from "@/lib/api";
import type { UdyamView } from "@/lib/documents-api";
import { errorKey } from "@/lib/errors";
import { useStep } from "@/lib/journey";

/** Help with Udyam registration: why, what is needed, the steps, the official site; and saving the number. */
export default function UdyamPage() {
  const { t, language, ready } = useLanguage();
  // Part of step 4 (documents): open while documents can be added, not once the file is sent.
  const { journey, error: loadError } = useStep("documents");
  const application = journey?.application;
  const [udyam, setUdyam] = useState<UdyamView | null>(null);
  const [number, setNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const id = application?.application.id;

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const found = await api<UdyamView>(`/applications/${id}/udyam`);
      setUdyam(found);
      setNumber(found.number ?? "");
    } catch (e) {
      setError(errorKey(e));
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function save(body: { status: "registered"; number: string } | { status: "not_registered" }) {
    setBusy(true);
    setError(null);
    try {
      setUdyam(await api<UdyamView>(`/applications/${id}/udyam`, { method: "PUT", body }));
    } catch (e) {
      setError(errorKey(e, { 400: "udyamBadFormat" }));
    } finally {
      setBusy(false);
    }
  }

  if (!ready || !udyam) {
    const shown = loadError ?? error;
    return <ShellMessage tab="home">{shown && <ErrorText>{t(shown)}</ErrorText>}</ShellMessage>;
  }
  const g = udyam.guide;

  return (
    <AppShell title={t("udyamTitle")} back="/apply/documents" tab="home">
      <div>
        <p className="mt-1">{g.why[language]}</p>
        <p className="mt-2 font-medium text-brand-dark">{g.free[language]}</p>
      </div>

      <Card>
        <h2 className="text-lg font-semibold">{t("udyamHaveTitle")}</h2>
        {udyam.status && (
          <p role="status" className="mt-2 rounded-xl border border-brand/15 bg-brand-tint px-4 py-3">
            {udyam.status === "registered" ? t("udyamSaved", { number: udyam.number ?? "" }) : t("udyamNotYetSaved")}
          </p>
        )}
        <form
          className="mt-3 flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void save({ status: "registered", number });
          }}
        >
          <label htmlFor="udyam" className="text-sm font-medium">
            {t("udyamNumberLabel")}
          </label>
          <input
            id="udyam"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            placeholder="UDYAM-KR-00-0000000"
            autoCapitalize="characters"
            className="field font-mono text-lg uppercase"
          />
          <span className="text-sm text-ink-soft">{t("udyamNumberHint")}</span>
          <ErrorText>{error && t(error)}</ErrorText>
          <Button type="submit" disabled={busy || !number.trim()}>
            {t("udyamSave")}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => save({ status: "not_registered" })}>
            {t("udyamNotYet")}
          </Button>
        </form>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold">{t("udyamNeedTitle")}</h2>
        <ul className="mt-2 list-disc pl-5">
          {g.needs.map((n) => (
            <li key={n.en}>{n[language]}</li>
          ))}
        </ul>
        <h2 className="mt-4 text-lg font-semibold">{t("udyamStepsTitle")}</h2>
        <ol className="mt-2 list-decimal pl-5">
          {g.steps.map((s) => (
            <li key={s.en} className="mb-1">
              {s[language]}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-ink-soft">{g.noPan[language]}</p>
        <p className="mt-2 font-medium text-danger-dark">{g.never[language]}</p>
        <a
          href={g.portal}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 flex min-h-12 items-center justify-center rounded-xl border-2 border-brand px-5 py-3 text-lg font-semibold text-brand"
        >
          {t("udyamOpenPortal")} ↗
        </a>
      </Card>

      <Link href="/apply/documents" className="self-start text-brand underline underline-offset-4">
        {t("udyamBack")}
      </Link>
    </AppShell>
  );
}
