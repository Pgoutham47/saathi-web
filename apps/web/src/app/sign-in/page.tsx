"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthScreen, Button, ErrorText, FooterLink, Loading } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, getMe, type User } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { PREFILL_PHONE_KEY, nextScreen } from "@/lib/routing";

/** The 10 digits of an Indian mobile number, or null. The API checks again. */
function tenDigits(input: string) {
  const digits = input.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

const pretty = (digits: string) => `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;

export default function SignInPage() {
  const router = useRouter();
  const { t, language, setLanguage, ready } = useLanguage();
  const [phone, setPhone] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  // A number typed on the front page carries over, once.
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(PREFILL_PHONE_KEY);
      sessionStorage.removeItem(PREFILL_PHONE_KEY);
      // Reading sessionStorage can only happen after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved) setPhone(`${saved.slice(0, 5)} ${saved.slice(5)}`);
    } catch {
      // Storage blocked: they type it here.
    }
  }, []);

  if (!ready) return <Loading />;

  async function sendCode(digits: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ sent: boolean; devCode?: string }>("/auth/phone/code", {
        method: "POST",
        body: { phone: digits, language },
      });
      setSentTo(digits);
      setDevCode(res.devCode ?? null);
      setCode("");
    } catch (e) {
      setError(errorKey(e, { 400: "badPhone" }));
    } finally {
      setBusy(false);
    }
  }

  async function onPhone(event: React.FormEvent) {
    event.preventDefault();
    const digits = tenDigits(phone);
    if (!digits) return setError("badPhone");
    await sendCode(digits);
  }

  async function onCode(event: React.FormEvent) {
    event.preventDefault();
    if (!sentTo) return;
    if (!/^\d{6}$/.test(code)) return setError("badCode");
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ user: User }>("/auth/phone/verify", {
        method: "POST",
        body: { phone: sentTo, code, language },
      });
      // A returning person keeps the language they chose before.
      setLanguage(res.user.language);
      const me = await getMe();
      router.replace(me ? nextScreen(me) : "/");
    } catch (e) {
      setError(errorKey(e, { 400: "badCode", 401: "wrongCode", 403: "staffUsesEmail" }));
      setBusy(false);
    }
  }

  return (
    <AuthScreen intro={t("tagline")} footer={<FooterLink href="/staff">{t("staffLink")}</FooterLink>}>
      {!sentTo ? (
        <form onSubmit={onPhone} className="flex flex-col gap-4" noValidate>
          <h1 className="text-xl font-bold tracking-tight">{t("signInTitle")}</h1>
          <label htmlFor="phone" className="-mb-2 text-[15px] font-semibold">
            {t("phoneLabel")}
          </label>
          <div className="flex items-stretch overflow-hidden rounded-xl border-[1.5px] border-line-strong bg-white transition-[border-color,box-shadow] focus-within:border-brand focus-within:shadow-[0_0_0_3px_rgb(11_95_75/0.16)]">
            <span className="flex items-center border-r border-line bg-paper px-3.5 text-lg font-medium text-ink-soft">+91</span>
            <input
              id="phone"
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="98450 12345"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="min-h-14 w-full px-3 text-xl tracking-wide outline-none"
              aria-describedby="phone-hint"
              autoFocus
            />
          </div>
          <p id="phone-hint" className="-mt-2 text-sm text-ink-soft">
            {t("phoneHint")}
          </p>
          <ErrorText>{error && t(error)}</ErrorText>
          <Button type="submit" busy={busy}>
            {t("sendCode")}
          </Button>
        </form>
      ) : (
        <form onSubmit={onCode} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-bold tracking-tight">{t("codeTitle")}</h1>
            <p className="text-ink-soft">{t("codeSentTo", { phone: pretty(sentTo) })}</p>
          </div>
          {devCode && (
            <p className="rounded-xl border border-note-line bg-note px-4 py-3 text-[15px]" data-testid="dev-code">
              {t("devCode", { code: devCode })}
            </p>
          )}
          <label htmlFor="code" className="-mb-2 text-[15px] font-semibold">
            {t("codeLabel")}
          </label>
          <input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className="field min-h-14 text-center text-2xl font-semibold tracking-[0.5em]"
            autoFocus
          />
          <ErrorText>{error && t(error)}</ErrorText>
          <Button type="submit" busy={busy}>
            {t("verify")}
          </Button>
          <div className="flex justify-between gap-4">
            <Button variant="link" onClick={() => (setSentTo(null), setError(null))}>
              {t("changeNumber")}
            </Button>
            <Button variant="link" onClick={() => sendCode(sentTo)} disabled={busy}>
              {t("resend")}
            </Button>
          </div>
        </form>
      )}
    </AuthScreen>
  );
}
