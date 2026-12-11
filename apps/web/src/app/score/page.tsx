"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell, type Nav } from "@/components/app-shell";
import { LanguageSwitcher } from "@/components/language-switcher";
import { StaffShell } from "@/components/staff-shell";
import { Card, ErrorText, Loading } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, getMe, type Me } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import type { PublicGroup, ScoreMethod } from "@/lib/score-api";

/** Public, no sign-in: how the readiness score works, its weights, that it is not calibrated yet, and last month's fairness check. */
export default function ScorePage() {
  const { t, language, ready } = useLanguage();
  const [data, setData] = useState<ScoreMethod | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const router = useRouter();
  // Who is really signed in (not what this browser tab showed before): null for a visitor. Undefined: not known yet.
  const [me, setMe] = useState<Me | null>();

  useEffect(() => {
    getMe()
      .then((found) => setMe(found ?? null))
      .catch(() => setMe(null));
  }, []);

  const role = me?.user.role;
  // Whose tabs to keep. False: a visitor, or staff, who have none (staff get their own frame below).
  const nav: Nav | false = role === "applicant" || role === "helper" || role === "federation" ? role : false;

  useEffect(() => {
    api<ScoreMethod>("/score/method")
      .then(setData)
      .catch((e) => setError(errorKey(e)));
  }, []);

  if (!ready || me === undefined || (!data && !error)) return <Loading />;

  const monthName = (m: string) => new Intl.DateTimeFormat(`${language}-IN`, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`));
  const dateName = (d: string) => new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  const groupName = (g: string) => t(`scoreGroup.${g}` as MessageKey);

  const content = (
    <>
      {role === "lender" || role === "agency" || role === "admin" ? null : <LanguageSwitcher />}
      <h2 className="text-2xl font-bold">{t("scorePageTitle")}</h2>
      <p className="text-lg">{t("scorePageIntro")}</p>
      {/* Only for visitors: someone signed in would be sent on to their own home (a bank's desk, say) by /start. */}
      {me === null && (
        <Link href="/start" className="self-start text-brand underline underline-offset-4">
          {t("scoreSignIn")}
        </Link>
      )}
      <ErrorText>{error && t(error)}</ErrorText>

      <Card className="flex flex-col gap-2 border-brand">
        <h2 className="text-lg font-semibold">{t("scoreNotDecisionTitle")}</h2>
        <p>{t("scoreNotDecision")}</p>
        {data && <p className="rounded-xl border border-note-line bg-note px-3 py-2">⚠ {data.method.label[language]}</p>}
      </Card>

      {data && (
        <>
          <section className="grid gap-3 lg:grid-cols-2 lg:gap-4">
            <h2 className="text-xl font-semibold lg:col-span-2">{t("scoreInputsTitle")}</h2>
            {data.method.inputs.map((input) => (
              <Card key={input.id} className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-semibold">{input.name[language]}</h3>
                  <span className="shrink-0 rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand">{t("scoreWeight", { weight: String(input.weight) })}</span>
                </div>
                <p>{input.measures[language]}</p>
                <p className="text-sm">
                  <span className="font-semibold">{t("scoreBandsText")}: </span>
                  {input.bands[language]}
                </p>
                <p className="text-sm text-ink-soft">
                  <span className="font-semibold">{t("scoreFairText")}: </span>
                  {t(`scoreFair.${input.id}` as MessageKey)}
                </p>
              </Card>
            ))}
          </section>

          <Card className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">{t("scoreBandsTitle")}</h2>
            <ul className="list-disc pl-5">
              <li>{t("scoreBandReady")}</li>
              <li>{t("scoreBandGetting")}</li>
              <li>{t("scoreBandNeeds")}</li>
            </ul>
          </Card>

          <Card className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">{t("scoreNeverTitle")}</h2>
            <p>{t("scoreNever")}</p>
            <h2 className="mt-2 text-lg font-semibold">{t("scoreChecksTitle")}</h2>
            <p>{t("scoreChecks")}</p>
          </Card>

          <Card className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">
              {t("scoreCalibTitle")}: {t("scoreNotCalibrated")}
            </h2>
            {data.calibration.status === "not_enough_outcomes" ? (
              <p>{t("scoreCalibNotEnough", { outcomes: String(data.calibration.outcomes), needed: String(data.calibration.needed) })}</p>
            ) : (
              <>
                <p>{t("scoreCalibReady", { outcomes: String(data.calibration.outcomes) })}</p>
                <ul className="list-disc pl-5">
                  {data.calibration.bands.map((b) => (
                    <li key={b.band}>
                      {t(`scoreBand.${b.band}` as MessageKey)}: {b.onTimeRate === null ? t("scoreHidden") : `${b.onTimeRate}%`}
                    </li>
                  ))}
                </ul>
                {data.calibration.ordered !== null && <p>{data.calibration.ordered ? t("scoreCalibOrdered") : t("scoreCalibNotOrdered")}</p>}
              </>
            )}
          </Card>

          <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">{t("scoreFairnessTitle", { month: monthName(data.fairness.month) })}</h2>
            {data.fairness.files === 0 ? (
              <p>{t("scoreFairnessNone")}</p>
            ) : (
              <>
                <p>{t("scoreFairnessIntro", { files: String(data.fairness.files), min: String(data.fairness.minGroup) })}</p>
                <GroupTable groups={data.fairness.gender} name={groupName} />
                <GroupTable groups={data.fairness.area} name={groupName} />
                <p>{data.fairness.flagged ? t("scoreGapsSome", { n: String(data.fairness.flagged) }) : t("scoreGapsNone")}</p>
              </>
            )}
            <p className={data.fairness.proxyCheckPassed ? "text-brand" : "text-danger"}>{data.fairness.proxyCheckPassed ? t("scoreProxyPassed") : t("scoreProxyFailed")}</p>
          </Card>

          <p className="text-sm text-ink-soft">{t("scoreVersion", { version: data.method.version, date: dateName(data.method.publishedOn) })}</p>
        </>
      )}
    </>
  );

  // Bank, office and admin staff read it in their own desktop frame, with their sections and sign out.
  if (me && (role === "lender" || role === "agency" || role === "admin")) {
    return (
      <StaffShell me={me}>
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">{content}</div>
      </StaffShell>
    );
  }

  return (
    <AppShell
      title={t("scoreHowLink")}
      back={() => (window.history.length > 1 ? router.back() : router.push("/"))}
      tab={nav === "helper" ? "people" : nav === "federation" ? "groups" : "home"}
      nav={nav}
    >
      {content}
    </AppShell>
  );
}

function GroupTable({ groups, name }: { groups: PublicGroup[]; name: (g: string) => string }) {
  const { t } = useLanguage();
  const pct = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${v}%`);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-line text-ink-soft">
            <th className="py-1 pr-2 font-semibold">{t("scoreColGroup")}</th>
            <th className="py-1 pr-2 font-semibold">{t("scoreColFiles")}</th>
            <th className="py-1 pr-2 font-semibold">{t("scoreColApproved")}</th>
            <th className="py-1 pr-2 font-semibold">{t("scoreColReady")}</th>
            <th className="py-1 font-semibold">{t("scoreColMedian")}</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <tr key={g.group} className="border-b border-line">
              <td className="py-1 pr-2">{name(g.group)}</td>
              {g.suppressed ? (
                <td colSpan={4} className="py-1 text-ink-soft">
                  {t("scoreHidden")}
                </td>
              ) : (
                <>
                  <td className="py-1 pr-2">{g.files}</td>
                  <td className="py-1 pr-2">{pct(g.approvalRate)}</td>
                  <td className="py-1 pr-2">{pct(g.readyShare)}</td>
                  <td className="py-1">{g.medianScore ?? "—"}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
