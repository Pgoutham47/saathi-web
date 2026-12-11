"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Language } from "@/lib/api";
import { MESSAGES, type MessageKey } from "./messages";

const STORAGE_KEY = "saathi.language";

interface LanguageState {
  language: Language;
  /** False until the saved choice has been read; screens show a neutral loading state until then. */
  ready: boolean;
  setLanguage: (language: Language) => void;
  t: (key: MessageKey, values?: Record<string, string>) => string;
}

const LanguageContext = createContext<LanguageState | null>(null);

function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "kn" || value === "hi";
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>("en");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch {
      // Storage can be blocked; English it is.
    }
    // Reading localStorage can only happen after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isLanguage(saved)) setLanguageState(saved);
    setReady(true);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Not saved; it still applies to this visit.
    }
  }, []);

  const t = useCallback(
    (key: MessageKey, values?: Record<string, string>) => {
      const text = MESSAGES[language][key] ?? MESSAGES.en[key] ?? key;
      return values ? text.replace(/\{(\w+)\}/g, (_, name: string) => values[name] ?? `{${name}}`) : text;
    },
    [language],
  );

  const value = useMemo(() => ({ language, ready, setLanguage, t }), [language, ready, setLanguage, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage must be used inside LanguageProvider");
  return value;
}
