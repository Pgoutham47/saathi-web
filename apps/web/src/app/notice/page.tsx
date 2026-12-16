"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Checkbox } from "@/components/controls";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Brand, Button, Card, ErrorText, Loading, Screen } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, getMe, type Me, type Notice } from "@/lib/api";
import { errorKey } from "@/lib/errors";

/** The itemised privacy notice, in the person's language. Agreeing to it is required before anything else. */
export default function NoticePage() {
  const router = useRouter();
  const { t, language, ready } = useLanguage();
  const [me, setMe] = useState<Me | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  // The yes to AI is separate and starts unticked: Saathi works without it.
  const [ai, setAi] = useState(false);

  useEffect(() => {
    getMe()
      .then((found) => (found ? setMe(found) : router.replace("/")))
      .catch((e) => setError(errorKey(e)));
  }, [router]);

  const loadNotice = useCallback(() => {
    api<Notice>(`/consent/notice?language=${language}`)
      .then(setNotice)
      .catch((e) => setError(errorKey(e)));
  }, [language]);

  useEffect(() => {
    if (ready) loadNotice();
  }, [ready, loadNotice]);

  async function agree() {
    if (!notice) return;
    setBusy(true);
    setError(null);
    try {
      await api("/consent", { method: "POST", body: { noticeVersion: notice.version, language: notice.language, ai } });
      router.replace("/home");
    } catch (e) {
      // 409: the notice changed while it was open; show the new one.
      if (errorKey(e) === "generic") loadNotice();
      setError(errorKey(e));
      setBusy(false);
    }
  }

  async function notNow() {
    await api("/auth/sign-out", { method: "POST" }).catch(() => undefined);
    router.replace("/");
  }

  if (!me || !notice) {
    return error ? (
      <Screen>
        <ErrorText>{t(error)}</ErrorText>
      </Screen>
    ) : (
      <Loading />
    );
  }

  const agreed = me.consent.given;
  const dateFormat = new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: "long" });

  return (
    <Screen>
      <Brand />
      <LanguageSwitcher signedIn />
      <article className="flex flex-col gap-5" lang={notice.language}>
        <h1 className="text-2xl font-bold">{notice.title}</h1>
        <p className="text-lg">{notice.intro}</p>

        <Card>
          <h2 className="mb-3 text-lg font-semibold">{t("noticeWhat")}</h2>
          <ul className="flex flex-col gap-4">
            {notice.items.map((item) => (
              <li key={item.data}>
                <p className="font-semibold">{item.data}</p>
                <p className="text-ink-soft">{item.why}</p>
              </li>
            ))}
          </ul>
        </Card>

        <section>
          <h2 className="text-lg font-semibold">{t("noticeWho")}</h2>
          <p>{notice.whoSees}</p>
        </section>
        <section>
          <h2 className="text-lg font-semibold">{t("noticeKept")}</h2>
          <p>{notice.kept}</p>
        </section>
        <section>
          <h2 className="text-lg font-semibold">{t("noticeRights")}</h2>
          <ul className="list-disc pl-6">
            {notice.rights.map((right) => (
              <li key={right}>{right}</li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="text-lg font-semibold">{t("noticeComplain")}</h2>
          <p>{notice.complain}</p>
          {notice.grievanceContact && (
            <p>
              <a className="text-brand underline" href={`mailto:${notice.grievanceContact}`}>
                {notice.grievanceContact}
              </a>
            </p>
          )}
        </section>
        <p className="text-sm text-ink-soft">{t("noticeVersion", { version: notice.version })}</p>
      </article>

      <ErrorText>{error && t(error)}</ErrorText>
      {agreed ? (
        <>
          {me.consent.givenAt && <p>{t("agreedOn", { date: dateFormat.format(new Date(me.consent.givenAt)) })}</p>}
          <Button variant="secondary" onClick={() => router.push("/me/data")}>
            {t("back")}
          </Button>
        </>
      ) : (
        <div className="sticky bottom-0 -mx-5 flex flex-col gap-3 border-t border-line bg-paper px-5 py-4">
          <Checkbox checked={ai} onChange={setAi} hint={notice.aiChoiceHint} className="rounded-xl bg-brand-tint px-3 py-2.5 text-[15px]">
            {notice.aiChoice}
          </Checkbox>
          <Button onClick={agree} disabled={busy}>
            {notice.agree}
          </Button>
          <Button variant="link" className="self-center" onClick={notNow}>
            {t("notNow")}
          </Button>
        </div>
      )}
    </Screen>
  );
}
