"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AgentTodo } from "@/components/agent-todo";
import { AppShell, Fold, Icon, LinkButton, ShellMessage, useDesktop } from "@/components/app-shell";
import { ApplicationStatus } from "@/components/application-status";
import { ReadinessCard } from "@/components/readiness-card";
import { StepList, StepTiles } from "@/components/steps";
import { Card, ErrorText, buttonClass } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { getMe, type Me } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { loadJourney, type Journey } from "@/lib/journey";
import { nextScreen } from "@/lib/routing";

/**
 * Home: the one step to do next, with Continue fixed at the bottom. Everything else (all steps, the score) folds away.
 * Once sent: where the application is and what the bank or office asks for. Settings live on the Me tab.
 * On a laptop it is a dashboard instead: the next step large, every step at a glance, and the score beside them.
 */
export default function HomePage() {
  const router = useRouter();
  const { t, language, ready } = useLanguage();
  const desktop = useDesktop();
  const [me, setMe] = useState<Me | null>(null);
  const [journey, setJourney] = useState<Journey | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);

  useEffect(() => {
    getMe()
      .then(async (found) => {
        if (!found) return router.replace("/");
        if (nextScreen(found) !== "/home") return router.replace(nextScreen(found));
        setMe(found);
        setJourney(await loadJourney());
      })
      .catch((e) => setError(errorKey(e)));
  }, [router]);

  if (!me || !journey || !ready) return <ShellMessage tab="home">{error && <ErrorText>{t(error)}</ErrorText>}</ShellMessage>;

  const app = journey.application?.application;
  const choice = app?.stage === "chosen" ? app.choice : null;
  const next = journey.next;
  const chosenName = choice ? (choice.path === "bank_loan" ? t("bankLoan") : (app?.choiceName?.[language] ?? "")) : null;

  if (desktop) {
    const done = journey.steps.filter((s) => s.state === "done").length;
    return (
      <AppShell title={t("tabHome")} tab="home" width="wide">
        <div className="flex flex-col gap-1">
          <h2 className="text-3xl font-bold tracking-tight">{me.user.name ? `${t("hello")}, ${me.user.name}` : t("hello")}</h2>
          {chosenName && (
            <p className="text-lg text-ink-soft">
              {t("chosenLabel")}: <span className="font-semibold text-ink">{chosenName}</span>
            </p>
          )}
        </div>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex min-w-0 flex-col gap-6">
            {next && (
              <section className="relative overflow-hidden rounded-3xl bg-brand p-8 text-white shadow-raised">
                <svg aria-hidden viewBox="0 0 400 200" className="pointer-events-none absolute -top-16 -right-28 w-[36rem] opacity-[0.10]" fill="none" stroke="#fff" strokeWidth="1.5">
                  <circle cx="300" cy="80" r="70" />
                  <circle cx="300" cy="80" r="110" />
                  <circle cx="300" cy="80" r="150" />
                </svg>
                <div className="relative flex flex-col gap-3">
                  <p className="text-sm font-semibold tracking-wide text-white/80 uppercase">
                    {t("journeyStepNow")} · {t("journeyOf", { n: String(next.number), total: String(journey.steps.length) })}
                  </p>
                  <h3 className="max-w-2xl text-3xl leading-tight font-bold tracking-tight">{t(`journey.${next.id}` as MessageKey)}</h3>
                  <p className="max-w-xl text-lg text-white/85">{next.id === "documents" && journey.missingDocument ? journey.missingDocument.label[language] : t(`journeyWhy.${next.id}` as MessageKey)}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
                    <Link href={next.href} className={`${buttonClass("primary", "lg", false)} !bg-white px-7 !text-brand !shadow-none hover:!bg-brand-soft`}>
                      {app ? t("journeyContinue") : t("journeyStart")}
                      <Icon d="M5 12h14M13 6l6 6-6 6" className="size-5" />
                    </Link>
                    <span className="text-white/80">{t("journeyDoneCount", { done: String(done), total: String(journey.steps.length) })}</span>
                  </div>
                  <div className="mt-2 flex max-w-md gap-1.5" aria-hidden>
                    {journey.steps.map((s) => (
                      <span key={s.id} className={`h-1.5 flex-1 rounded-full ${s.state === "done" ? "bg-white" : s.id === next.id ? "bg-white/50" : "bg-white/20"}`} />
                    ))}
                  </div>
                </div>
              </section>
            )}

            {journey.sent && app && <ApplicationStatus applicationId={app.id} />}

            <Card className="flex flex-col gap-5 p-6">
              <div className="flex flex-col gap-1">
                <h3 className="text-lg font-semibold">{t("journeyAllSteps")}</h3>
                <p className="text-ink-soft">{journey.sent ? t("journeySentNote") : t("journeyIntro")}</p>
              </div>
              <StepTiles journey={journey} />
            </Card>

            {journey.sent && app && <AgentTodo applicationId={app.id} />}
          </div>

          <div className="flex flex-col gap-6 xl:sticky xl:top-28">
            {choice && app ? (
              <ReadinessCard path={`/applications/${app.id}/readiness`} audience="applicant" />
            ) : (
              <Card className="flex flex-col gap-3 p-6">
                <h3 className="text-lg font-semibold">{t("scoreTitle")}</h3>
                <p className="text-ink-soft">{t("scoreLater")}</p>
                <Link href="/score" className="self-start font-medium text-brand underline-offset-4 hover:underline">
                  {t("scoreHowLink")} →
                </Link>
              </Card>
            )}
            <Card className="flex flex-col gap-3 p-6">
              <span aria-hidden className="flex size-11 items-center justify-center rounded-full bg-brand-soft text-brand">
                <Icon d="M4 5h16v11H9l-5 4z" />
              </span>
              <h3 className="text-lg font-semibold">{t("deskHelpTitle")}</h3>
              <p className="text-ink-soft">{t("deskHelpBody")}</p>
              <Link href="/apply" className={`${buttonClass("secondary", "md", false)} self-start`}>
                {t("tabAsk")}
              </Link>
            </Card>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title={t("appName")}
      tab="home"
      action={next && <LinkButton href={next.href}>{app ? t("journeyContinue") : t("journeyStart")}</LinkButton>}
    >
      <h2 className="text-2xl font-bold">{me.user.name ? `${t("hello")}, ${me.user.name}` : t("hello")}</h2>

      {choice && (
        <p className="text-ink-soft">
          {t("chosenLabel")}: <span className="font-semibold text-ink">{chosenName}</span>
        </p>
      )}

      {next && (
        <Card className="flex flex-col gap-3 border-2 border-brand">
          <p className="text-sm font-semibold text-brand">
            {t("journeyStepNow")} · {t("journeyOf", { n: String(next.number), total: String(journey.steps.length) })}
          </p>
          <div className="flex gap-1" aria-hidden>
            {journey.steps.map((s) => (
              <span key={s.id} className={`h-1.5 flex-1 rounded-full ${s.state === "done" ? "bg-brand" : s.id === next.id ? "bg-brand/40" : "bg-line"}`} />
            ))}
          </div>
          <h3 className="text-xl font-bold">{t(`journey.${next.id}` as MessageKey)}</h3>
          <p className="text-ink-soft">{next.id === "documents" && journey.missingDocument ? journey.missingDocument.label[language] : t(`journeyWhy.${next.id}` as MessageKey)}</p>
        </Card>
      )}

      {journey.sent && app && <ApplicationStatus applicationId={app.id} />}

      <Fold title={t("journeyAllSteps")}>
        <StepList journey={journey} continueButton={false} />
      </Fold>

      {journey.sent && app && (
        <Fold title={t("todoTitle")}>
          <AgentTodo applicationId={app.id} />
        </Fold>
      )}

      {choice && app && (
        <Fold title={t("fileCheck")}>
          <ReadinessCard path={`/applications/${app.id}/readiness`} audience="applicant" />
        </Fold>
      )}
    </AppShell>
  );
}
