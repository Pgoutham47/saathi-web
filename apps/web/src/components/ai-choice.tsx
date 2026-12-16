"use client";

import { useEffect, useState } from "react";
import { Button, Card, ErrorText } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, type AiChoice } from "@/lib/api";
import { errorKey } from "@/lib/errors";

/** The person's own yes or no to AI (data goes to Anthropic in the USA). Off unless they said yes; they can change it here. */
export function AiChoiceCard({ className = "" }: { className?: string }) {
  const { t } = useLanguage();
  const [choice, setChoice] = useState<AiChoice | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  useEffect(() => {
    api<AiChoice>("/consent/ai")
      .then(setChoice)
      .catch((e) => setError(errorKey(e)));
  }, []);

  async function set(allow: boolean) {
    setBusy(true);
    setError(null);
    try {
      setChoice(await api<AiChoice>("/consent/ai", { method: "PUT", body: { allow } }));
    } catch (e) {
      setError(errorKey(e));
    } finally {
      setBusy(false);
    }
  }

  if (!choice) return error ? <ErrorText>{t(error)}</ErrorText> : null;
  const serverOff = !choice.features.chat && !choice.features.reading && !choice.features.team;
  return (
    <Card className={`flex flex-col gap-3 ${className}`}>
      <h3 className="font-semibold">{t("aiTitle")}</h3>
      <p className="text-ink-soft">{t(choice.allowed ? "aiOnBody" : "aiOffBody")}</p>
      {serverOff && <p className="text-sm text-ink-soft">{t("aiServerOff")}</p>}
      <ErrorText>{error && t(error)}</ErrorText>
      <Button variant={choice.allowed ? "secondary" : "primary"} onClick={() => set(!choice.allowed)} disabled={busy}>
        {t(choice.allowed ? "aiTurnOff" : "aiTurnOn")}
      </Button>
    </Card>
  );
}
