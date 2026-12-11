"use client";

import { Select } from "@/components/controls";
import { useLanguage } from "@/i18n/language";
import { LANGUAGE_NAMES, LANGUAGE_ORDER } from "@/i18n/messages";
import { api, type Language } from "@/lib/api";

/** Three buttons, each in its own script. Signed-in people also have the choice saved to their account. */
export function LanguageSwitcher({ signedIn = false, onChanged, compact = false }: { signedIn?: boolean; onChanged?: () => void; compact?: boolean }) {
  const { language, setLanguage, t } = useLanguage();

  async function choose(code: Language) {
    if (code === language) return;
    setLanguage(code);
    if (signedIn) {
      await api("/me", { method: "PATCH", body: { language: code } }).catch(() => undefined);
      onChanged?.();
    }
  }

  // A small menu for a desktop top bar.
  if (compact) {
    return (
      <div className="w-32">
        <Select
          size="sm"
          aria-label={t("language")}
          value={language}
          onChange={(code) => choose(code as Language)}
          options={LANGUAGE_ORDER.map((code) => ({ value: code, label: LANGUAGE_NAMES[code], lang: code }))}
        />
      </div>
    );
  }

  return (
    <div role="group" aria-label={t("language")} className="flex gap-1 rounded-xl bg-paper p-1 ring-1 ring-line ring-inset">
      {LANGUAGE_ORDER.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={language === code}
          onClick={() => choose(code)}
          className={`min-h-11 flex-1 rounded-lg px-2 text-base transition-all ${
            language === code ? "bg-white font-semibold text-brand shadow-card ring-1 ring-line" : "text-ink-soft hover:text-ink"
          }`}
        >
          {LANGUAGE_NAMES[code]}
        </button>
      ))}
    </div>
  );
}
