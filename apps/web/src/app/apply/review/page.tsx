"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AppShell, Fold, LinkButton, ShellMessage } from "@/components/app-shell";
import { BankManager } from "@/components/bank-manager";
import { Checkbox } from "@/components/controls";
import { Button, ErrorText } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, ApiError, type Language } from "@/lib/api";
import type { FileSection, FileView } from "@/lib/documents-api";
import { errorKey } from "@/lib/errors";
import { useStep } from "@/lib/journey";

const VOICE_LANG: Record<Language, string> = { en: "en-IN", kn: "kn-IN", hi: "hi-IN" };

/** The browser's own speech, in the applicant's language. */
function useReadAloud(language: Language) {
  const [speaking, setSpeaking] = useState<string | null>(null);
  const [noVoice, setNoVoice] = useState(false);

  const stop = useCallback(() => {
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    setSpeaking(null);
  }, []);

  useEffect(() => stop, [stop, language]);

  const speak = useCallback(
    (key: string, texts: string[]) => {
      if (typeof speechSynthesis === "undefined") return setNoVoice(true);
      speechSynthesis.cancel();
      const voices = speechSynthesis.getVoices();
      const voice = voices.find((v) => v.lang === VOICE_LANG[language]) ?? voices.find((v) => v.lang.startsWith(language));
      // Some phones load their voices late; if none is found for the language, say so instead of reading in another one.
      if (voices.length && !voice) return setNoVoice(true);
      setNoVoice(false);
      setSpeaking(key);
      texts.forEach((text, i) => {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = VOICE_LANG[language];
        if (voice) u.voice = voice;
        u.rate = 0.9;
        if (i === texts.length - 1) u.onend = () => setSpeaking(null);
        speechSynthesis.speak(u);
      });
    },
    [language],
  );

  return { speaking, noVoice, speak, stop };
}

const sentences = (section: FileSection, lang: Language) =>
  `${section.title[lang]}. ${section.fields.map((f) => `${f.label[lang]}: ${f.value[lang]}.`).join(" ")}`;

/**
 * Steps 5 and 6: the whole application, shown and read aloud; the applicant approves it, then sends it.
 * Once sent it can still be read here, but not changed.
 */
export default function ReviewPage() {
  const router = useRouter();
  const { t, language, ready } = useLanguage();
  const { journey, error: loadError } = useStep("approve", { afterSending: true });
  const application = journey?.application;
  const [file, setFile] = useState<FileView | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const voice = useReadAloud(language);
  const id = application?.application.id;

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setFile(await api<FileView>(`/applications/${id}/file`));
    } catch (e) {
      setError(errorKey(e));
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // While the income detective is writing, look again now and then: its story joins the file when it is done.
  const storyWorking = !!file?.storyWorking;
  useEffect(() => {
    if (!storyWorking) return;
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, [storyWorking, load]);

  async function approve() {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      setFile(await api<FileView>(`/applications/${id}/file/approve`, { method: "POST", body: { digest: file.digest } }));
      setConfirmed(false);
      router.push("/apply/send");
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.message.includes("file-changed")) {
        setError("reviewFileChanged");
        await load();
      } else setError(errorKey(e));
    } finally {
      setBusy(false);
    }
  }

  if (!ready || !file || !journey) {
    const shown = loadError ?? error;
    return <ShellMessage tab="home">{shown && <ErrorText>{t(shown)}</ErrorText>}</ShellMessage>;
  }

  const date = (iso: string) => new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  const approvedNow = file.approval?.current;

  // At the bottom: approve (after ticking the box), then on to Send; once sent, back home.
  const action = file.sentAt ? (
    <LinkButton href="/home">{t("journeyToHome")}</LinkButton>
  ) : approvedNow ? (
    <LinkButton href="/apply/send">
      {t("journeyNext")}: {t("journey.send")}
    </LinkButton>
  ) : file.missing.length > 0 ? null : (
    <>
      <Checkbox checked={confirmed} onChange={setConfirmed} className="rounded-xl bg-brand-tint px-3 py-2.5 text-[15px]">
        <span className="font-normal">{t("reviewConfirm")}</span>
      </Checkbox>
      <Button disabled={!confirmed || busy || !file.canApprove} onClick={approve}>
        {t("reviewApprove")}
      </Button>
    </>
  );

  return (
    <AppShell title={t("journey.approve")} back={file.sentAt ? "/home" : "/apply/documents"} tab="home" progress={{ n: 5, total: journey.steps.length }} action={action}>
      <p className="text-ink-soft">{t("reviewIntro")}</p>

      <Button
        variant="secondary"
        onClick={() => (voice.speaking === "all" ? voice.stop() : voice.speak("all", file.sections.map((s) => sentences(s, language))))}
      >
        {voice.speaking === "all" ? t("reviewStop") : t("reviewListen")}
      </Button>
      {voice.noVoice && <p className="rounded-xl border border-note-line bg-note px-4 py-3">{t("reviewNoVoice")}</p>}

      <ErrorText>{error && t(error)}</ErrorText>
      {file.sentAt && !file.waitingForOffice && <p className="rounded-xl border border-brand/15 bg-brand-tint px-4 py-3 font-semibold">{t("reviewSent", { date: date(file.sentAt) })}</p>}
      {file.sentAt && file.waitingForOffice && <p className="rounded-xl border border-note-line bg-note px-4 py-3">{t("reviewSentNoOffice", { date: date(file.sentAt) })}</p>}
      {approvedNow && !file.sentAt && <p className="rounded-xl border border-brand/15 bg-brand-tint px-4 py-3 font-semibold">{t("reviewApproved", { date: date(file.approval!.approvedAt) })}</p>}
      {!file.sentAt && file.approval && !file.approval.current && <p className="rounded-xl border border-note-line bg-note px-4 py-3">{t("reviewChangedSince")}</p>}
      {!file.sentAt && file.storyWorking && <p className="rounded-xl border border-note-line bg-note px-4 py-3" role="status">{t("teamReviewWorking")}</p>}
      {!file.sentAt && file.missing.length > 0 && <p className="rounded-xl bg-danger-soft px-4 py-3 text-danger-dark">{t("reviewMissing")}</p>}
      {!file.sentAt && file.missing.includes("bank_records") && (
        <>
          <p className="text-ink-soft">{t("reviewMissingIncome")}</p>
          <LinkButton href="/apply/income" variant="secondary">{t("todoOpenIncome")}</LinkButton>
        </>
      )}

      <p className="text-sm text-ink-soft">{t("reviewTapSection")}</p>
      <div className="flex flex-col gap-2">
        {file.sections.map((section) => (
          <Fold key={section.id} title={section.title[language]} detail={section.fields.some((f) => f.note === "missing") ? t("reviewMissing") : undefined}>
            <Button
              variant="link"
              aria-label={`${t("reviewListenSection")}: ${section.title[language]}`}
              onClick={() => (voice.speaking === section.id ? voice.stop() : voice.speak(section.id, [sentences(section, language)]))}
            >
              {voice.speaking === section.id ? t("reviewStop") : t("reviewListenSection")}
            </Button>
            <dl className="mt-2 flex flex-col gap-2">
              {section.fields.map((f, i) => (
                <div key={i} className="flex flex-col">
                  <dt className="text-sm text-ink-soft">{f.label[language]}</dt>
                  <dd className={f.note === "missing" ? "font-medium text-danger-dark" : ""}>
                    {f.value[language]}
                    {f.note === "masked" && <span className="ml-2 text-sm text-ink-soft">({t("reviewMasked")})</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </Fold>
        ))}
      </div>
      {!file.sentAt && id && <BankManager applicationId={id} digest={file.digest} />}
      {!file.sentAt && <p className="text-sm text-ink-soft">{t("reviewNothingSent")}</p>}
    </AppShell>
  );
}
