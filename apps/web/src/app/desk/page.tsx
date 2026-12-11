"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon, RowLink } from "@/components/app-shell";
import { StaffMessage, StaffShell } from "@/components/staff-shell";
import { buttonClass, EmptyState, ErrorText, LoadingBlock, Notice } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, ApiError } from "@/lib/api";
import { rupees, type Desk, type Inbox, type InboxFile, type LendingStatus } from "@/lib/desk-api";
import { errorKey } from "@/lib/errors";
import { AGE_LATE, deskQueue, districtName, FileRows, isDone, isMine, isWaiting, rememberInbox, useFigureText, useStaff } from "./desk-ui";

/** Where each file is, for the bar in the figures card: one colour per stage, in the order a file moves. */
const STAGES: { label: MessageKey; color: string; statuses: LendingStatus[] }[] = [
  { label: "deskStatus.received", color: "bg-brand", statuses: ["received", "unrouted"] },
  { label: "deskStatus.reply_received", color: "bg-[#3f8f7a]", statuses: ["reply_received"] },
  { label: "deskStatus.waiting_on_applicant", color: "bg-[#e0b84a]", statuses: ["waiting_on_applicant", "offer_pending"] },
  { label: "deskStatus.approved", color: "bg-[#8cc3b1]", statuses: ["approved", "offer_accepted", "offer_declined", "subsidy_approved"] },
  { label: "deskStageGiven", color: "bg-[#c9e3da]", statuses: ["loan_given", "subsidy_released"] },
  { label: "deskStatus.rejected", color: "bg-[#e3a59f]", statuses: ["rejected"] },
];

const APPROVED: LendingStatus[] = ["approved", "offer_accepted", "offer_pending", "offer_declined", "loan_given", "subsidy_approved", "subsidy_released"];

/** What the officer does next with a file of theirs, in one line. */
function nextStep(f: InboxFile, desk: Desk): MessageKey {
  if (f.status === "reply_received") return "deskNext.reply";
  if (f.status === "offer_accepted") return "deskNext.approvedLender";
  if (f.status === "approved" && desk === "lender") return "offerPublish";
  if (f.status === "approved") return desk === "agency" ? "deskNext.approvedAgency" : "deskNext.approvedLender";
  if (f.status === "subsidy_approved") return "deskNext.subsidyApproved";
  return "deskNext.new";
}

/**
 * The lender's or agency's desk, built like the applicant's Home: a hello, then one big card with the file to open
 * next, then the rest of the officer's own files in order. Files with the applicant and finished files fold away. The
 * branch's figures sit in a card to the side (below on smaller screens).
 */
export default function DeskPage() {
  const { t, ready } = useLanguage();
  const me = useStaff("lender", "agency");
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [noOrg, setNoOrg] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  useEffect(() => {
    if (!me) return;
    api<Inbox>("/desk/files")
      .then((found) => setInbox(rememberInbox(found.files) && found))
      .catch((e) => (e instanceof ApiError && e.status === 403 ? setNoOrg(true) : setError(errorKey(e))));
  }, [me]);

  if (!me || !ready) return <StaffMessage me={me} />;
  const files = inbox?.files ?? [];
  const mine = deskQueue(files);
  const waiting = files.filter(isWaiting);
  const done = files.filter(isDone);
  const desk = inbox?.organisation.kind ?? "lender";

  return (
    <StaffShell me={me} badges={{ "/desk": { n: mine.length } }}>
      <ErrorText>{error && t(error)}</ErrorText>
      {noOrg && (
        <Notice tone="warn">
          <p>{t("deskNoOrg")}</p>
        </Notice>
      )}
      {!inbox && !noOrg && !error && <LoadingBlock />}
      {inbox && (
        <>
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{me.user.name ? `${t("hello")}, ${me.user.name}` : t("hello")}</h1>
              <p className="text-ink-soft">{inbox.organisation.name}</p>
            </div>
          </header>

          {files.length === 0 ? (
            <EmptyState title={t("deskEmpty")} icon="M4 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
          ) : (
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="flex min-w-0 flex-col gap-6">
                <>
                    {mine.length > 0 && (
                      <p className="-mb-3 flex items-baseline gap-2 text-lg font-semibold">
                        {t("deskNeedsYou")}
                        <span className="text-sm font-normal text-ink-soft">{mine.length === 1 ? t("deskNeedsYouOne") : t("deskNeedsYouMany", { n: String(mine.length) })}</span>
                      </p>
                    )}
                    {mine.length ? <NextFile file={mine[0]} left={mine.length - 1} desk={desk} /> : <AllClear waiting={waiting.length} />}

                    {mine.length > 1 && (
                      <section aria-labelledby="up-next" className="flex flex-col gap-3">
                        <h2 id="up-next" className="flex items-baseline gap-2 text-lg font-semibold">
                          {t("deskUpNext")}
                          <span className="text-sm font-normal text-ink-soft">{t("deskOldestFirst")}</span>
                        </h2>
                        <FileRows files={mine.slice(1)} />
                      </section>
                    )}

                    <div className="flex flex-col gap-3">
                      <RowLink
                        href="/desk/files?show=waiting"
                        title={`${t("deskWaitingApplicant")} (${waiting.length})`}
                        detail={waiting.length ? openRequestsText(waiting, t) : t("deskWaitingNone")}
                      />
                      <RowLink href="/desk/files?show=done" title={`${t("deskFilterDone")} (${done.length})`} detail={t("deskDoneDetail")} />
                      <RowLink href="/desk/files" title={`${t("navAllFiles")} (${files.length})`} detail={t("deskAllFilesDetail")} />
                    </div>
                </>
              </div>
              <BranchFigures inbox={inbox} />
            </div>
          )}
        </>
      )}
    </StaffShell>
  );
}

function openRequestsText(files: InboxFile[], t: ReturnType<typeof useLanguage>["t"]) {
  const n = files.reduce((sum, f) => sum + f.openRequests, 0);
  return n === 1 ? t("deskOpenRequest1") : t("deskOpenRequests", { n: String(n) });
}

/** The one file to open next, large, like the applicant's "Step now" card. */
function NextFile({ file, left, desk }: { file: InboxFile; left: number; desk: Desk }) {
  const { t } = useLanguage();
  const fig = useFigureText();
  const late = file.figures.daysToDecision === null && file.figures.daysOpen >= AGE_LATE;
  const open = file.figures.daysOpen < 1 ? t("deskCameToday") : t("deskOpenFor", { days: fig.days(Math.floor(file.figures.daysOpen)) });

  return (
    <section aria-labelledby="next-file" className="relative overflow-hidden rounded-3xl bg-brand p-6 text-white shadow-raised md:p-8">
      <svg aria-hidden viewBox="0 0 400 200" className="pointer-events-none absolute -top-16 -right-28 w-[36rem] opacity-[0.10]" fill="none" stroke="#fff" strokeWidth="1.5">
        <circle cx="300" cy="80" r="70" />
        <circle cx="300" cy="80" r="110" />
        <circle cx="300" cy="80" r="150" />
      </svg>
      <div className="relative flex flex-col gap-3">
        <p className="text-sm font-semibold tracking-wide text-white/80 uppercase">{t("deskNextFile")}</p>
        <div className="flex flex-col gap-1">
          <h2 id="next-file" className="text-3xl leading-tight font-bold tracking-tight">
            {file.applicantName ?? "—"}
          </h2>
          <p className="text-lg text-white/85">
            {file.schemeName ?? t("deskPlainLoan")}
            {file.amount ? ` · ${rupees(file.amount)}` : ""}
            {file.district ? ` · ${districtName(file.district)}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm font-semibold">
          <span className="rounded-full bg-white/15 px-3 py-1">{t(`deskStatus.${file.status}` as MessageKey)}</span>
          {file.figures.daysToDecision === null && (
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 ${late ? "bg-white text-danger-dark" : "bg-white/15"}`}>
              {late && <Icon d="M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" className="size-4" />}
              {open}
            </span>
          )}
        </div>
        <p className="max-w-xl text-white/85">{t(nextStep(file, desk))}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link href={`/desk/files/${file.id}`} className={`${buttonClass("primary", "lg", false)} !bg-white px-7 !text-brand !shadow-none hover:!bg-brand-soft`}>
            {t("deskOpenFile")}
            <Icon d="M5 12h14M13 6l6 6-6 6" className="size-5" />
          </Link>
          <span className="text-white/80">{left === 0 ? t("deskLastOne") : left === 1 ? t("deskOneMore") : t("deskMoreAfter", { n: String(left) })}</span>
        </div>
      </div>
    </section>
  );
}

/** Nothing waiting on the officer. */
function AllClear({ waiting }: { waiting: number }) {
  const { t } = useLanguage();
  return (
    <section className="flex items-center gap-4 rounded-3xl border border-brand/20 bg-brand-soft p-6 md:p-8">
      <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand text-white">
        <Icon d="M5 12.5l4.5 4.5L19 7.5" />
      </span>
      <div className="flex flex-col gap-0.5">
        <h2 className="text-xl font-bold text-brand">{t("deskAllCaughtUp")}</h2>
        <p className="text-ink-soft">{waiting ? t("deskAllCaughtUpWaiting", { n: String(waiting) }) : t("deskAllCaughtUpNone")}</p>
      </div>
    </section>
  );
}

/** "Following the money" for the branch: where files are, the money asked for, and how much asking it took. */
function BranchFigures({ inbox }: { inbox: Inbox }) {
  const { t } = useLanguage();
  const { files, totals } = inbox;
  const stages = STAGES.map((s) => ({ ...s, count: files.filter((f) => s.statuses.includes(f.status)).length })).filter((s) => s.count > 0);
  const sum = (keep: (f: InboxFile) => boolean) => files.filter(keep).reduce((n, f) => n + (f.amount ?? 0), 0);
  const open = sum((f) => isMine(f) || isWaiting(f));
  const approved = sum((f) => APPROVED.includes(f.status));
  const none = "–";

  return (
    <aside aria-labelledby="figures" className="grid gap-x-8 gap-y-5 rounded-2xl border border-line bg-white p-6 shadow-card md:grid-cols-2 xl:sticky xl:top-24 xl:grid-cols-1">
      <div className="flex flex-col gap-0.5 md:col-span-2 xl:col-span-1">
        <h2 id="figures" className="text-lg font-semibold">
          {t("deskFigures")}
        </h2>
        <p className="text-sm text-ink-soft">{t("deskFilesCount", { n: String(totals.files) })}</p>
      </div>

      <div className="flex flex-col gap-2.5">
        <div className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-paper" aria-hidden>
          {stages.map((s) => (
            <span key={s.label} className={`${s.color} h-full`} style={{ flexGrow: s.count }} />
          ))}
        </div>
        <ul className="flex flex-col gap-1 text-sm">
          {stages.map((s) => (
            <li key={s.label} className="flex items-center gap-2">
              <span aria-hidden className={`size-2.5 rounded-sm ${s.color}`} />
              <span className="flex-1 text-ink-soft">{t(s.label)}</span>
              <span className="font-semibold tabular">{s.count}</span>
            </li>
          ))}
        </ul>
      </div>

      <dl className="flex flex-col divide-y divide-line border-t border-line text-sm md:border-t-0 xl:border-t">
        <Figure label={t("deskMoneyOpen")} value={open ? rupees(open) : none} />
        <Figure label={t("deskMoneyApproved")} value={approved ? rupees(approved) : none} />
        <Figure label={t("deskAvgDays")} value={totals.averageDaysToDecision === null ? none : String(totals.averageDaysToDecision)} />
        <Figure label={t("deskAvgRounds")} value={totals.averageRounds === null ? none : String(totals.averageRounds)} />
        <Figure label={t("deskNoRounds")} value={t("deskOfFiles", { n: String(totals.filesWithNoRounds), total: String(totals.files) })} />
      </dl>
    </aside>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2.5">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="shrink-0 font-semibold tabular">{value}</dd>
    </div>
  );
}
