"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLanguage } from "@/i18n/language";
import type { Language } from "@/lib/api";

/**
 * Voice in the interview, with the browser's own speech: free, no recording is sent to Saathi.
 * Reading aloud uses the phone's voices; hearing uses the browser's voice typing (Chrome sends the audio to Google to
 * turn it into words, which the privacy notice says). Where a language isn't supported, the buttons step aside and
 * the screen says so: tapping and typing always work.
 */

const VOICE_LANG: Record<Language, string> = { en: "en-IN", kn: "kn-IN", hi: "hi-IN" };

interface RecognitionResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start(): void;
  abort(): void;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const STORAGE_KEY = "saathi.readAloud";

/** Reading aloud in the applicant's language, if this phone has a voice for it. */
export function useSpeech(language: Language) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speaking, setSpeaking] = useState<string | null>(null);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    if (!supported) return;
    const load = () => setVoices(speechSynthesis.getVoices());
    load();
    // Many phones load their voices a moment after the page.
    speechSynthesis.addEventListener("voiceschanged", load);
    return () => speechSynthesis.removeEventListener("voiceschanged", load);
  }, [supported]);

  useEffect(
    () => () => {
      if (supported) speechSynthesis.cancel();
    },
    [supported, language],
  );

  const voice = voices.find((v) => v.lang === VOICE_LANG[language]) ?? voices.find((v) => v.lang.toLowerCase().startsWith(language));
  // Never read Kannada with an English voice: without a voice for the language, there is no reading aloud.
  const canSpeak = supported && !!voice;

  const stop = useCallback(() => {
    if (supported) speechSynthesis.cancel();
    setSpeaking(null);
  }, [supported]);

  const speak = useCallback(
    (key: string, text: string) => {
      if (!canSpeak || !voice) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = VOICE_LANG[language];
      u.voice = voice;
      u.rate = 0.9;
      u.onend = () => setSpeaking((current) => (current === key ? null : current));
      u.onerror = () => setSpeaking(null);
      setSpeaking(key);
      speechSynthesis.speak(u);
    },
    [canSpeak, voice, language],
  );

  return { supported, canSpeak, voicesLoaded: voices.length > 0, speaking, speak, stop };
}

type HearError = "voiceNotHeard" | "voiceMicBlocked" | "voiceNoHearLanguage";

/** Hearing the applicant, in their language, through the browser's voice typing. */
export function useHearing(language: Language) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<HearError | null>(null);
  const [unsupportedLanguages, setUnsupported] = useState<Language[]>([]);
  const current = useRef<Recognition | null>(null);
  const [ctor, setCtor] = useState<RecognitionCtor | null>(null);

  useEffect(() => {
    // Only in the browser, after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCtor(() => recognitionCtor());
    return () => current.current?.abort();
  }, []);

  const canHear = !!ctor && !unsupportedLanguages.includes(language);

  const listen = useCallback(
    () =>
      new Promise<string | null>((resolve) => {
        if (!ctor) return resolve(null);
        current.current?.abort();
        const r = new ctor();
        r.lang = VOICE_LANG[language];
        r.interimResults = false;
        r.maxAlternatives = 1;
        r.continuous = false;
        let heard: string | null = null;
        r.onresult = (event) => {
          heard = event.results[0]?.[0]?.transcript?.trim() || null;
        };
        r.onerror = (event) => {
          if (event.error === "not-allowed" || event.error === "service-not-allowed") setError("voiceMicBlocked");
          else if (event.error === "language-not-supported") {
            setUnsupported((list) => [...list, language]);
            setError("voiceNoHearLanguage");
          } else setError("voiceNotHeard");
        };
        r.onend = () => {
          setListening(false);
          current.current = null;
          if (!heard) setError((e) => e ?? "voiceNotHeard");
          resolve(heard);
        };
        setError(null);
        setListening(true);
        current.current = r;
        try {
          r.start();
        } catch {
          setListening(false);
          resolve(null);
        }
      }),
    [ctor, language],
  );

  return { supported: !!ctor, canHear, listening, error, listen };
}

const SpeakerIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 5 6 9H3v6h3l5 4V5z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
  </svg>
);

const MicIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </svg>
);

/** A small "listen" button next to a message. Hidden when the phone has no voice for the language. */
export function SpeakButton({ id, text, speech }: { id: string; text: string; speech: ReturnType<typeof useSpeech> }) {
  const { t } = useLanguage();
  if (!speech.canSpeak) return null;
  const on = speech.speaking === id;
  return (
    <button
      type="button"
      onClick={() => (on ? speech.stop() : speech.speak(id, text))}
      aria-label={on ? t("voiceStop") : t("voiceSpeak")}
      aria-pressed={on}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${on ? "bg-brand text-white" : "text-ink-soft hover:bg-brand-soft"}`}
    >
      <SpeakerIcon />
    </button>
  );
}

/**
 * "Read Saathi's messages aloud", a switch in the top bar: when on, each new message from Saathi is spoken as it
 * arrives. The choice is kept on this phone. Hidden when the phone has no voice for the language.
 */
export function ReadAloudToggle({ latest, speech }: { latest: { id: string; text: string } | null; speech: ReturnType<typeof useSpeech> }) {
  const { t } = useLanguage();
  const [on, setOn] = useState(false);
  const lastSpoken = useRef<string | null>(null);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOn(localStorage.getItem(STORAGE_KEY) === "on");
    } catch {
      // Storage blocked: off.
    }
  }, []);

  const { speak, canSpeak } = speech;
  useEffect(() => {
    if (!on || !canSpeak || !latest || lastSpoken.current === latest.id) return;
    lastSpoken.current = latest.id;
    speak(latest.id, latest.text);
  }, [on, canSpeak, latest, speak]);

  if (!speech.canSpeak) return null;
  const toggle = () => {
    const next = !on;
    setOn(next);
    // Turning it on reads the latest message straight away.
    lastSpoken.current = next ? null : lastSpoken.current;
    if (!next) speech.stop();
    try {
      localStorage.setItem(STORAGE_KEY, next ? "on" : "off");
    } catch {
      // Not kept; still applies now.
    }
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={t("voiceReadAloud")}
      title={t("voiceReadAloud")}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${on ? "bg-brand text-white" : "text-ink-soft hover:bg-brand-soft"}`}
    >
      <SpeakerIcon />
    </button>
  );
}

/** A microphone button that hands back what was heard, e.g. into the message box. */
export function MicButton({ onText, disabled }: { onText: (text: string) => void; disabled?: boolean }) {
  const { t, language } = useLanguage();
  const hearing = useHearing(language);
  if (!hearing.canHear) return null;
  return (
    <span className="relative flex shrink-0">
      {/* Why nothing was typed: not heard, or the microphone is blocked. */}
      {hearing.error && (
        <span role="status" className="absolute bottom-full left-0 mb-2 w-64 rounded-xl border border-note-line bg-note px-3 py-2 text-sm shadow">
          {t(hearing.error)}
        </span>
      )}
      <button
        type="button"
        disabled={disabled || hearing.listening}
        onClick={async () => {
          const heard = await hearing.listen();
          if (heard) onText(heard);
        }}
        aria-label={hearing.listening ? t("voiceListening") : t("voiceSpeakAnswer")}
        className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 ${hearing.listening ? "animate-pulse border-brand bg-brand text-white" : "border-line bg-white text-ink"} disabled:opacity-60`}
      >
        <MicIcon />
      </button>
    </span>
  );
}
