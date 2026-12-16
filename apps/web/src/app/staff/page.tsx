"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { HelperReportsAdmin } from "@/components/helper-report";
import { LanguageSwitcher } from "@/components/language-switcher";
import { StaffShell, staffNav } from "@/components/staff-shell";
import { AuthScreen, Button, ErrorText, FooterLink, Loading } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, getMe, type Me } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { nextScreen } from "@/lib/routing";

/** What each admin section is for, on the admin's overview. */
const HUB_DETAIL: Record<string, MessageKey> = {
  "/desk/admin": "deskSetup",
  "/admin/schemes": "adminSchemes",
  "/admin/reports": "scoreAdminReports",
  "/admin/federations": "gFedOpenView",
};

/** Staff sign in with email and password, then go to their own pages; an admin gets an overview of the admin sections. */
export default function StaffPage() {
  const router = useRouter();
  const { t, ready } = useLanguage();
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getMe()
      .then(setMe)
      .catch(() => setMe(null));
  }, []);

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/auth/staff/sign-in", { method: "POST", body: { email, password } });
      setPassword("");
      setMe(await getMe());
    } catch (e) {
      setError(errorKey(e, { 400: "wrongLogin", 401: "wrongLogin" }));
    } finally {
      setBusy(false);
    }
  }

  // Lenders, agencies and federations work from their own pages; helpers from theirs. Only an admin stays here.
  const elsewhere = me && me.user.role !== "applicant" && me.user.role !== "admin" ? nextScreen(me) : null;
  useEffect(() => {
    if (elsewhere) router.replace(elsewhere);
  }, [elsewhere, router]);

  if (me === undefined || !ready || elsewhere) return <Loading />;

  if (me?.user.role === "admin") {
    return (
      <StaffShell me={me}>
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{t("staffHome")}</h1>
          <p className="text-ink-soft">{t("staffHubIntro")}</p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2">
          {staffNav("admin")
            .filter((item) => item.href !== "/staff")
            .map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="group flex h-full items-start gap-4 rounded-2xl border border-line bg-white p-5 shadow-card transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-raised"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-lg font-semibold">{t(item.label)}</span>
                    <span className="text-ink-soft">{t(HUB_DETAIL[item.href] ?? item.label)}</span>
                  </span>
                  <span aria-hidden className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-paper text-ink-soft transition-colors group-hover:bg-brand group-hover:text-white">
                    →
                  </span>
                </Link>
              </li>
            ))}
        </ul>
        <HelperReportsAdmin />
      </StaffShell>
    );
  }

  return (
    <AuthScreen
      intro={t("staffIntro")}
      footer={
        <>
          <div className="w-full max-w-xs">
            <LanguageSwitcher />
          </div>
          <FooterLink href="/start">{t("applicantPage")}</FooterLink>
        </>
      }
    >
      <form onSubmit={signIn} className="flex flex-col gap-4">
        <h1 className="text-xl font-bold tracking-tight">{t("staffTitle")}</h1>
        <label className="flex flex-col gap-1.5 text-[15px] font-semibold">
          {t("email")}
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="field"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-[15px] font-semibold">
          {t("password")}
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="field"
          />
        </label>
        <ErrorText>{error && t(error)}</ErrorText>
        <Button type="submit" busy={busy}>
          {t("verify")}
        </Button>
      </form>
    </AuthScreen>
  );
}
