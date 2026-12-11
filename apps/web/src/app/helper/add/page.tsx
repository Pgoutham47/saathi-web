"use client";

import { Segmented } from "@/components/controls";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell, ShellMessage } from "@/components/app-shell";
import { Field, fieldClass, refusalKey } from "@/components/group-ui";
import { Button, ErrorText, Notice as Callout } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import { LANGUAGE_NAMES, LANGUAGE_ORDER, type MessageKey } from "@/i18n/messages";
import { api, type Language, type Notice } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { useHelper } from "../use-helper";

/** Adding a person: the code goes to their phone; they read it out after seeing the privacy notice in their language. */
export default function AddPersonPage() {
  const router = useRouter();
  const { t, ready, language: myLanguage } = useLanguage();
  const { me, error: meError } = useHelper();
  const [phone, setPhone] = useState("");
  const [language, setLanguage] = useState<Language>(myLanguage);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!sent) return;
    api<Notice>(`/consent/notice?language=${language}`)
      .then(setNotice)
      .catch(() => setNotice(null));
  }, [sent, language]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ sent: boolean; devCode?: string }>("/helpers/clients", { method: "POST", body: { phone } });
      setSent(true);
      setDevCode(res.devCode ?? null);
    } catch (e) {
      setError(errorKey(e, { 400: "badPhone" }));
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/helpers/clients/verify", { method: "POST", body: { phone, code, language, ...(name.trim() ? { name: name.trim() } : {}) } });
      router.push("/helper");
    } catch (e) {
      setError(refusalKey(e) ?? errorKey(e, { 400: "badCode", 401: "wrongCode" }));
      setBusy(false);
    }
  }

  if (!ready || !me) {
    return (
      <ShellMessage tab="people" nav="helper">
        {meError && <ErrorText>{t(meError)}</ErrorText>}
      </ShellMessage>
    );
  }

  return (
    <AppShell title={t("gAddPerson")} back="/helper" tab="people" nav="helper">
      {!sent ? (
        <form onSubmit={send} className="flex flex-col gap-3">
          <Field label={t("gPersonPhone")}>
            <input className={fieldClass} type="tel" inputMode="numeric" autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </Field>
          <Button type="submit" disabled={busy}>
            {t("sendCode")}
          </Button>
        </form>
      ) : (
        <form onSubmit={verify} className="flex flex-col gap-3">
          <p role="status">{t("gCodeSent")}</p>
          {devCode && (
            <Callout tone="warn">
              <p className="text-sm">{t("devCode", { code: devCode })}</p>
            </Callout>
          )}
          <Field label={t("gPersonLanguage")}>
            <Segmented value={language} onChange={setLanguage} label={t("gPersonLanguage")} options={LANGUAGE_ORDER.map((l) => ({ value: l, label: <span lang={l}>{LANGUAGE_NAMES[l]}</span> }))} />
          </Field>
          {notice && (
            <div className="flex flex-col gap-2">
              <p className="font-medium">{t("gShowNotice")}</p>
              <div lang={language} className="scroll-thin max-h-72 overflow-y-auto rounded-xl border border-line bg-white p-4 text-sm shadow-card">
                <p className="font-semibold">{notice.title}</p>
                <p className="mb-2">{notice.intro}</p>
                <ul className="flex list-disc flex-col gap-1 pl-5">
                  {notice.items.map((item) => (
                    <li key={item.data}>
                      <span className="font-medium">{item.data}</span>: {item.why}
                    </li>
                  ))}
                </ul>
                <p className="mt-2">{notice.whoSees}</p>
                <p className="mt-2">{notice.agree}</p>
              </div>
            </div>
          )}
          <Field label={t("gPersonName")}>
            <input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="off" />
          </Field>
          <Field label={t("gPersonCode")}>
            <input className={fieldClass} inputMode="numeric" autoComplete="off" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} required />
          </Field>
          <Button type="submit" disabled={busy}>
            {t("gConfirmPerson")}
          </Button>
        </form>
      )}
      <ErrorText>{error && t(error)}</ErrorText>
    </AppShell>
  );
}
