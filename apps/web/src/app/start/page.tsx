"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthScreen, Button, FooterLink, Loading } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import { LANGUAGE_NAMES, LANGUAGE_ORDER } from "@/i18n/messages";
import { getMe } from "@/lib/api";
import { nextScreen } from "@/lib/routing";

/** Start: someone signed in goes on; everyone else picks a language, then signs in. */
export default function StartPage() {
  const router = useRouter();
  const { t, language, setLanguage, ready } = useLanguage();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    getMe()
      .then((me) => (me ? router.replace(nextScreen(me)) : setChecking(false)))
      .catch(() => setChecking(false));
  }, [router]);

  if (checking || !ready) return <Loading />;

  return (
    <AuthScreen
      intro={t("tagline")}
      footer={
        <>
          <FooterLink href="/score" strong>
            {t("scoreHowLink")}
          </FooterLink>
          <FooterLink href="/staff">{t("staffLink")}</FooterLink>
        </>
      }
    >
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-xl font-bold tracking-tight">{t("chooseLanguage")}</legend>
        {LANGUAGE_ORDER.map((code) => {
          const on = language === code;
          return (
            <label
              key={code}
              lang={code}
              className={`relative flex min-h-16 cursor-pointer items-center gap-4 rounded-2xl border-2 px-4 text-xl transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/20 ${
                on ? "border-brand bg-brand-tint font-semibold" : "border-line bg-white hover:border-line-strong"
              }`}
            >
              <input type="radio" name="language" value={code} checked={on} onChange={() => setLanguage(code)} className="sr-only" />
              <span aria-hidden className={`flex size-10 shrink-0 items-center justify-center rounded-full text-lg font-bold ${on ? "bg-brand text-white" : "bg-paper text-ink-soft"}`}>
                {LANGUAGE_GLYPH[code]}
              </span>
              <span className="flex-1">{LANGUAGE_NAMES[code]}</span>
              <span aria-hidden className={`flex size-6 items-center justify-center rounded-full border-2 ${on ? "border-brand bg-brand text-white" : "border-line-strong"}`}>
                {on && (
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                )}
              </span>
            </label>
          );
        })}
      </fieldset>
      <Button onClick={() => router.push("/sign-in")}>{t("continue")} →</Button>
    </AuthScreen>
  );
}

/** One letter in each script, so the choice is recognisable before reading. */
const LANGUAGE_GLYPH: Record<string, string> = { kn: "ಅ", hi: "अ", en: "A" };
