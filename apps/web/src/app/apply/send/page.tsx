"use client";

import { useRouter } from "next/navigation";
import { AppShell, RowLink, ShellMessage } from "@/components/app-shell";
import { SendFile } from "@/components/application-status";
import { Card, ErrorText } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import { useStep } from "@/lib/journey";

/** Step 6: send the approved application to the bank or scheme office. Locked until approved; home once sent. */
export default function SendPage() {
  const router = useRouter();
  const { t, language, ready } = useLanguage();
  const { journey, error } = useStep("send");
  const app = journey?.application?.application;

  if (!ready || !journey || !app) return <ShellMessage tab="home">{error && <ErrorText>{t(error)}</ErrorText>}</ShellMessage>;

  return (
    <AppShell
      title={t("journey.send")}
      back="/apply/review"
      tab="home"
      progress={{ n: 6, total: journey.steps.length }}
      action={<SendFile bare applicationId={app.id} onSent={() => router.push("/home")} />}
    >
      <Card className="flex flex-col gap-2 border-2 border-brand">
        <p className="font-semibold">✓ {t("sendIntro")}</p>
        {app.choice && (
          <p className="text-ink-soft">
            {t("chosenLabel")}: {app.choice.path === "bank_loan" ? t("bankLoan") : (app.choiceName?.[language] ?? "")}
          </p>
        )}
      </Card>
      <p className="text-ink-soft">{t("statusSendBody")}</p>
      <RowLink href="/apply/portal" title={t("reviewNextPortal")} />
    </AppShell>
  );
}
