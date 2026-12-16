"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/app-shell";
import { DatePicker, Field, Segmented, Select } from "@/components/controls";
import { BankOfferTerms } from "@/components/bank-offer-terms";
import { OfferForm } from "./offer-form";
import { ReadinessCard } from "@/components/readiness-card";
import { STAFF_SIDE, StaffMessage, StaffShell } from "@/components/staff-shell";
import { Badge, Button, ErrorText, LoadingBlock } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { LANGUAGE_NAMES } from "@/i18n/messages";
import { api, ApiError } from "@/lib/api";
import { DOCUMENT_KINDS, DOCUMENT_LABELS, REJECTION_REASONS, rupees, type DeskFile, type Inbox, type InboxFile } from "@/lib/desk-api";
import { errorKey } from "@/lib/errors";
import { Age, deskQueue, districtName, initials, inputClass, rememberedInbox, rememberInbox, Status, useStaff } from "../../desk-ui";

type AskRow = { kind: "document" | "question"; documentKind: string; note: string };
type Choice = "approve" | "ask" | "reject" | null;
type Section = "summary" | "requests" | "income" | "score" | "documents" | "guarantee" | "application" | "steps";
type SectionItem = { id: Section; label: string; icon: string; detail: string; flag?: boolean };
type Act = (path: string, body: unknown, done: MessageKey) => Promise<boolean>;

/** Today on this computer's calendar (not UTC, which is yesterday in India before 5:30 am). */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * One file on the officer's desk, built like an applicant screen: who it is, one green card with what to do now
 * (approve, ask or reject; then record the money), the key figures at a glance, and the rest of the file in folds.
 */
export function DeskFileView() {
  const { fileId } = useParams<{ fileId: string }>();
  const { t, language, ready } = useLanguage();
  const me = useStaff("lender", "agency");
  const [file, setFile] = useState<DeskFile | null>(null);
  const [queue, setQueue] = useState<InboxFile[] | null>(rememberedInbox());
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<MessageKey | null>(null);
  const [choice, setChoice] = useState<Choice>(null);
  const [section, setSection] = useState<Section>("summary");
  const [fullPhone, setFullPhone] = useState<string | null>(null);
  const actionRef = useRef<HTMLElement>(null);
  const [actionInView, setActionInView] = useState(true);

  /** The full number; each look is recorded in the applicant's history. */
  async function showPhone() {
    try {
      setFullPhone((await api<{ phone: string | null }>(`/desk/files/${fileId}/phone`)).phone);
    } catch (e) {
      setError(errorKey(e));
    }
  }

  const load = useCallback(async () => {
    try {
      setFile(await api<DeskFile>(`/desk/files/${fileId}`));
    } catch (e) {
      setError(errorKey(e, { 404: "deskFileNotFound" }));
    }
  }, [fileId]);

  /** The officer's files, for the amount asked and the count in the side menu. Not needed to work this file, so a failure is quiet. */
  const loadQueue = useCallback(async () => {
    try {
      setQueue(rememberInbox((await api<Inbox>("/desk/files")).files));
    } catch {
      setQueue([]);
    }
  }, []);

  useEffect(() => {
    if (!me) return;
    // Next keeps a page's state when the officer comes back to it: start clean, without an old error or "Approved." note.
    /* eslint-disable react-hooks/set-state-in-effect */
    setError(null);
    setDone(null);
    setChoice(null);
    setSection("summary");
    /* eslint-enable react-hooks/set-state-in-effect */
    void load();
    void loadQueue();
  }, [me, load, loadQueue]);

  // The bar at the bottom shows the main buttons once the green card is scrolled out of sight.
  useEffect(() => {
    const el = actionRef.current;
    if (!el) return;
    const seen = new IntersectionObserver(([entry]) => setActionInView(entry.isIntersecting), { rootMargin: "-64px 0px 0px 0px" });
    seen.observe(el);
    return () => seen.disconnect();
  }, [file, section]);

  const act: Act = async (path, body, doneKey) => {
    setBusy(true);
    setError(null);
    try {
      setFile(await api<DeskFile>(`/desk/files/${fileId}/${path}`, { method: "POST", body }));
      setChoice(null);
      setDone(doneKey);
      setSection("summary");
      void loadQueue();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return true;
    } catch (e) {
      setError(errorKey(e, { 409: "deskConflict" }));
      if (e instanceof ApiError && e.status === 409) await load();
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (!me || !ready) return <StaffMessage me={me} />;
  if (!file)
    return (
      <StaffShell me={me} badges={{ "/desk": { n: queue ? deskQueue(queue).length : 0 } }}>
        <TopNav />
        {error ? <ErrorText>{t(error)}</ErrorText> : <LoadingBlock />}
      </StaffShell>
    );

  const date = (iso: string) => new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: "medium" }).format(new Date(iso));
  const mine = queue ? deskQueue(queue) : [];
  const row = queue?.find((f) => f.id === file.id) ?? null;
  const asked = row?.amount ?? null;
  const canAct = file.can.decide || file.can.offer || file.can.loan || file.can.subsidy_approve || file.can.subsidy_release;

  function pick(c: Choice) {
    setChoice(c);
    setSection("summary");
    // After the summary (with the green card) is back on screen.
    setTimeout(() => actionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  function open(id: Section) {
    setSection(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const openRequests = file.requests.filter((r) => r.status === "open").length;
  const sections: SectionItem[] = [
    { id: "summary", label: t("deskSecSummary"), icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l3 3 5-6", detail: t(`deskStatus.${file.status}` as MessageKey), flag: canAct },
    { id: "requests", label: t("deskRequests"), icon: "M4 5h16v11H9l-5 4z", detail: requestsDetail(file, t), flag: file.status === "reply_received" || openRequests > 0 },
    { id: "income", label: t("deskIncome"), icon: "M4 20V11M10 20V5M16 20v-6M21 20H3", detail: incomeDetail(file, t) },
    { id: "score", label: t("scoreTitle"), icon: "M12 21a9 9 0 1 1 9-9M12 12l4-4", detail: t("deskScoreDetail") },
    { id: "documents", label: t("deskDocuments"), icon: "M7 3h7l5 5v13H7zM14 3v5h5", detail: t("deskDocsCount", { n: String(file.documents.length) }) },
    ...(file.guarantee ? [{ id: "guarantee" as const, label: t("deskGuarantee"), icon: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z", detail: file.guarantee.scheme }] : []),
    { id: "application", label: t("deskWholeFile"), icon: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01", detail: t("deskSecApplication") },
    { id: "steps", label: t("deskTimeline"), icon: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", detail: t("deskStepsCount", { n: String(file.timeline.length) }) },
  ];
  const here = sections.find((x) => x.id === section) ?? sections[0];

  return (
    <StaffShell
      me={me}
      side={
<FileMenu sections={sections} section={section} onOpen={open} />
      }
      badges={{ "/desk": { n: mine.length } }}
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 pb-20">
        <TopNav />

        <header className="flex items-start gap-4">
          <span aria-hidden className="hidden size-14 shrink-0 items-center justify-center rounded-full bg-brand-soft text-lg font-bold text-brand sm:flex">
            {initials(file.applicant.name ?? "?")}
          </span>
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-col gap-0.5">
              <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{file.applicant.name ?? "—"}</h1>
              <p className="text-lg text-ink-soft">
                {file.schemeName ?? t("deskPlainLoan")}
                {asked ? ` · ${rupees(asked)}` : ""}
                {file.district ? ` · ${districtName(file.district)}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
              <Status file={file} />
              <Age file={file} />
              <span className="text-ink-soft">{t("deskSpeaks", { language: LANGUAGE_NAMES[file.applicant.language] })}</span>
              {file.applicant.phone && (
                <span className="flex items-center gap-2 text-ink-soft tabular">
                  {fullPhone ?? file.applicant.phone}
                  {!fullPhone && (
                    <button type="button" className="font-semibold text-brand hover:underline" onClick={() => void showPhone()}>
                      {t("deskShowPhone")}
                    </button>
                  )}
                </span>
              )}
            </div>
          </div>
        </header>

        {done && <DoneBanner done={done} onClose={() => setDone(null)} />}
        <ErrorText>{error && t(error)}</ErrorText>

        {/* On a phone there is no side menu: the file's parts as tabs. */}
        <nav aria-label={t("deskSecMenu")} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:hidden">
          {sections.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={section === x.id}
              onClick={() => open(x.id)}
              className={`relative inline-flex min-h-10 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors ${
                section === x.id ? "border-brand bg-brand text-white" : "border-line bg-white text-ink-soft hover:text-ink"
              }`}
            >
              {x.label}
              {x.flag && section !== x.id && <span aria-hidden className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-danger ring-2 ring-paper" />}
            </button>
          ))}
        </nav>

        {section === "summary" ? (
          <>
            <section ref={actionRef} className="scroll-mt-24">
              <ActionCard file={file} asked={asked} busy={busy} choice={choice} setChoice={setChoice} act={act} date={date} />
            </section>
            {file.offer && <BankOfferTerms offer={file.offer} />}
            <Glance file={file} asked={asked} />
          </>
        ) : (
          <section aria-labelledby="file-part" className="flex animate-fade-in flex-col gap-4 rounded-2xl border border-line bg-white p-5 shadow-card md:p-6">
            <div className="flex items-start gap-3">
              <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Icon d={here.icon} className="size-5" />
              </span>
              <div className="flex flex-col">
                <h2 id="file-part" className="text-xl font-semibold tracking-tight">
                  {here.label}
                </h2>
                <p className="text-sm text-ink-soft">{here.detail}</p>
              </div>
            </div>
            {section === "requests" && <RequestsBody file={file} date={date} />}
            {section === "income" && <IncomeBody file={file} />}
            {section === "score" && <ReadinessCard path={`/desk/files/${fileId}/readiness`} audience="desk" />}
            {section === "documents" && <DocumentsBody file={file} />}
            {section === "guarantee" && file.guarantee && <p>{file.guarantee.text}</p>}
            {section === "application" && <SectionsBody file={file} />}
            {section === "steps" && <Timeline file={file} />}
          </section>
        )}
      </div>

      {canAct && (section !== "summary" || !actionInView) && <BottomBar file={file} onPick={pick} />}
    </StaffShell>
  );
}

/** Back to the desk. */
function TopNav() {
  const { t } = useLanguage();
  return (
    <Link href="/desk" className="-ml-2 inline-flex items-center gap-1.5 self-start rounded-lg px-2 py-1.5 text-sm font-semibold text-ink-soft transition-colors hover:bg-white hover:text-brand">
      <Icon d="M15 6l-6 6 6 6" className="size-[18px]" />
      {t("deskBackToDesk")}
    </Link>
  );
}

/** After a step: what happened. */
function DoneBanner({ done, onClose }: { done: MessageKey; onClose: () => void }) {
  const { t } = useLanguage();
  return (
    <div role="status" className="flex animate-pop-in items-center gap-4 rounded-2xl border border-brand/20 bg-brand-soft p-4">
      <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand text-white">
        <Icon d="M5 12.5l4.5 4.5L19 7.5" className="size-5" />
      </span>
      <p className="min-w-0 flex-1 font-semibold text-brand">{t(done)}</p>
      <button type="button" onClick={onClose} aria-label={t("deskClose")} className="flex size-8 items-center justify-center rounded-full text-ink-soft hover:bg-white">
        <Icon d="M6 6l12 12M18 6L6 18" className="size-4" />
      </button>
    </div>
  );
}

/** The one thing to do with this file now, large and green; once there is nothing to do, what happened. */
function ActionCard({
  file,
  asked,
  busy,
  choice,
  setChoice,
  act,
  date,
}: {
  file: DeskFile;
  asked: number | null;
  busy: boolean;
  choice: Choice;
  setChoice: (c: Choice) => void;
  act: Act;
  date: (iso: string) => string;
}) {
  const { t } = useLanguage();
  const open = file.requests.filter((r) => r.status === "open").length;

  if (file.can.decide) {
    const title = file.status === "waiting_on_applicant" ? "deskDo.waitingTitle" : "deskDo.decideTitle";
    const line = file.status === "reply_received" ? "deskDo.reply" : file.status === "waiting_on_applicant" ? "deskDo.waiting" : "deskDo.new";
    return (
      <GreenCard eyebrow={t("deskDoNow")} title={t(title)} line={t(line, { n: String(open) })}>
        <div className="grid gap-2.5 sm:flex sm:flex-wrap">
          <ChoiceButton active={choice === "approve"} strong onClick={() => setChoice(choice === "approve" ? null : "approve")} icon="M5 12.5l4.5 4.5L19 7.5">
            {t("deskApprove")}
          </ChoiceButton>
          <ChoiceButton active={choice === "ask"} onClick={() => setChoice(choice === "ask" ? null : "ask")} icon="M4 5h16v11H9l-5 4z">
            {open ? t("deskAskMore") : t("deskAskSomething")}
          </ChoiceButton>
          <ChoiceButton active={choice === "reject"} onClick={() => setChoice(choice === "reject" ? null : "reject")} icon="M6 6l12 12M18 6L6 18">
            {t("deskReject")}
          </ChoiceButton>
        </div>
        {choice === "approve" && (
          <Panel>
            <p className="font-semibold">{asked ? t("deskApproveConfirmAmount", { amount: rupees(asked) }) : t("deskApproveConfirm")}</p>
            <p className="text-sm text-ink-soft">{t("deskApproveNext")}</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button size="md" className="w-auto" disabled={busy} onClick={() => act("decision", { decision: "approve" }, "deskDone.approved")}>
                {t("deskApproveYes")}
              </Button>
              <Button size="md" className="w-auto" variant="secondary" onClick={() => setChoice(null)}>
                {t("cancel")}
              </Button>
            </div>
          </Panel>
        )}
        {choice === "ask" && (
          <Panel>
            <AskForm busy={busy} onAsk={(items) => act("requests", { items }, "deskDone.asked")} onCancel={() => setChoice(null)} />
          </Panel>
        )}
        {choice === "reject" && (
          <Panel>
            <RejectForm busy={busy} onReject={(body) => act("decision", body, "deskDone.rejected")} onCancel={() => setChoice(null)} />
          </Panel>
        )}
      </GreenCard>
    );
  }

  if (file.can.offer) return (
    <GreenCard eyebrow={t("deskDoNow")} title={t("offerPublish")} line={t("offerEntry")}>
      <Panel><OfferForm busy={busy} onSend={(terms) => act("offer", terms, "step.offer.published")} /></Panel>
    </GreenCard>
  );

  if (file.can.loan)
    return (
      <GreenCard eyebrow={t("deskDoNow")} title={t("deskDo.loanTitle")} line={t("deskDo.loan")}>
        <Panel>
          <AmountDateForm button={t("deskSaveLoan")} fixedAmount start={file.offer?.terms.principal ?? null} busy={busy} onSave={(amount, on) => act("loan", { amount, on }, "deskDone.loan")} />
        </Panel>
      </GreenCard>
    );

  if (file.can.subsidy_approve)
    return (
      <GreenCard eyebrow={t("deskDoNow")} title={t("deskDo.subsidyTitle")} line={t("deskDo.subsidyApprove")}>
        <Panel>
          <AmountDateForm button={t("deskSubsidyApprove")} start={null} busy={busy} onSave={(amount, on) => act("subsidy", { stage: "approved", amount, on }, "deskDone.subsidy")} />
        </Panel>
      </GreenCard>
    );

  if (file.can.subsidy_release)
    return (
      <GreenCard eyebrow={t("deskDoNow")} title={t("deskDo.releaseTitle")} line={t("deskDo.subsidyRelease", { amount: file.subsidy ? rupees(file.subsidy.amount) : "" })}>
        <Panel>
          <AmountDateForm button={t("deskSubsidyRelease")} start={null} noAmount busy={busy} onSave={(_, on) => act("subsidy", { stage: "released", on }, "deskDone.subsidy")} />
        </Panel>
      </GreenCard>
    );

  // Nothing left to decide: what happened, and the repayment checkpoints.
  const rejected = file.status === "rejected";
  return (
    <div className={`flex flex-col gap-4 rounded-3xl border p-6 md:p-8 ${rejected ? "border-danger/20 bg-danger-soft" : "border-brand/20 bg-brand-soft"}`}>
      <div className="flex items-start gap-4">
        <span aria-hidden className={`flex size-12 shrink-0 items-center justify-center rounded-full text-white ${rejected ? "bg-danger" : "bg-brand"}`}>
          <Icon d={rejected ? "M6 6l12 12M18 6L6 18" : "M5 12.5l4.5 4.5L19 7.5"} />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className={`text-xl font-bold ${rejected ? "text-danger-dark" : "text-brand"}`}>{t(`deskStatus.${file.status}` as MessageKey)}</h2>
          {rejected && file.decision.rejectionReason && <p className="font-semibold">{t(`reason.${file.decision.rejectionReason}` as MessageKey)}</p>}
          {rejected && file.decision.rejectionNote && <p className="text-ink-soft">“{file.decision.rejectionNote}”</p>}
          {file.loan && <p>{t("deskLoanLine", { amount: rupees(file.loan.amount), date: date(file.loan.on) })}</p>}
          {file.subsidy && (
            <p>
              {t("deskSubsidyLine", { amount: rupees(file.subsidy.amount) })}
              {file.subsidy.releasedOn ? ` · ${t("deskReleasedOn", { date: date(file.subsidy.releasedOn) })}` : ""}
            </p>
          )}
          {file.decidedAt && <p className="text-sm text-ink-soft">{t("deskDecidedOn", { date: date(file.decidedAt) })}</p>}
        </div>
      </div>
      {(file.status === "loan_given" || file.status === "subsidy_released") && <Repayment file={file} busy={busy} act={act} />}
    </div>
  );
}

function GreenCard({ eyebrow, title, line, children }: { eyebrow: string; title: string; line: string; children: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-brand p-6 text-white shadow-raised md:p-8">
      <svg aria-hidden viewBox="0 0 400 200" className="pointer-events-none absolute -top-16 -right-28 w-[36rem] opacity-[0.10]" fill="none" stroke="#fff" strokeWidth="1.5">
        <circle cx="300" cy="80" r="70" />
        <circle cx="300" cy="80" r="110" />
        <circle cx="300" cy="80" r="150" />
      </svg>
      <div className="relative flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-semibold tracking-wide text-white/80 uppercase">{eyebrow}</p>
          <h2 className="text-2xl leading-tight font-bold tracking-tight md:text-3xl">{title}</h2>
          <p className="max-w-2xl text-white/85">{line}</p>
        </div>
        {children}
      </div>
    </div>
  );
}

/** A white box inside the green card for a form. */
function Panel({ children }: { children: React.ReactNode }) {
  return <div className="flex animate-pop-in flex-col gap-3 rounded-2xl bg-white p-4 text-ink shadow-card md:p-5">{children}</div>;
}

function ChoiceButton({ active, strong, icon, onClick, children }: { active: boolean; strong?: boolean; icon: string; onClick: () => void; children: React.ReactNode }) {
  const look = active ? "bg-white text-brand ring-4 ring-white/30" : strong ? "bg-white text-brand hover:bg-brand-soft" : "bg-white/12 text-white ring-1 ring-white/30 ring-inset hover:bg-white/20";
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={`inline-flex min-h-12 items-center gap-2 rounded-xl px-5 font-semibold transition-colors ${look}`}>
      <Icon d={icon} className="size-5" />
      {children}
    </button>
  );
}

/** The main buttons, fixed at the bottom once the green card is out of sight, like the applicant app's main button. */
function BottomBar({ file, onPick }: { file: DeskFile; onPick: (c: Choice) => void }) {
  const { t } = useLanguage();
  return (
    <div className={`fixed inset-x-0 bottom-0 z-20 ${STAFF_SIDE} animate-fade-in border-t border-line bg-white/95 shadow-bar backdrop-blur-md`}>
      <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3 md:px-6">
        <span className="hidden min-w-0 flex-1 truncate font-semibold sm:block">{file.applicant.name}</span>
        <div className="flex flex-1 justify-end gap-2 sm:flex-none">
          {file.can.decide ? (
            <>
              <Button size="sm" className="w-auto" variant="secondary" onClick={() => onPick("reject")}>
                {t("deskReject")}
              </Button>
              <Button size="sm" className="w-auto" variant="secondary" onClick={() => onPick("ask")}>
                {t("deskAskSomething")}
              </Button>
              <Button size="sm" className="w-auto" onClick={() => onPick("approve")}>
                {t("deskApprove")}
              </Button>
            </>
          ) : (
            <Button size="sm" className="w-auto" onClick={() => onPick(null)}>
              {file.can.offer ? t("offerPublish") : file.can.loan ? t("deskDo.loanTitle") : t("deskDo.subsidyTitle")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** The figures an officer looks at first. */
function Glance({ file, asked }: { file: DeskFile; asked: number | null }) {
  const { t } = useLanguage();
  const income = file.income;
  const safe = income?.safeLoanAmount ?? null;
  const short = asked !== null && safe !== null && safe < asked;
  const matched = file.documents.some((d) => d.nameCheck === "matched");
  return (
    <section aria-label={t("deskGlance")} className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Tile label={t("deskAsksFor")} value={asked ? rupees(asked) : "–"} note={file.schemeName ?? t("deskPlainLoan")} />
      <Tile
        label={t("deskSafeLoan")}
        value={safe !== null ? rupees(safe) : "–"}
        note={safe === null ? t("deskNoIncomeYet") : short ? t("deskBelowAsk") : t("deskCoversAsk")}
        tone={safe === null ? "plain" : short ? "warn" : "good"}
      />
      <Tile
        label={t("deskMonthly")}
        value={income?.monthlyIncome != null ? rupees(income.monthlyIncome) : "–"}
        note={income?.trust ? t(`deskTrust.${income.trust}` as MessageKey) : t("deskNoIncomeYet")}
        tone={income?.trust === "low" || income?.trust === "not_usable" ? "warn" : "plain"}
      />
      <Tile label={t("deskDocuments")} value={String(file.documents.length)} note={matched ? t("deskAadhaarMatched") : t("deskDocsAdded")} tone={matched ? "good" : "plain"} />
    </section>
  );
}

function Tile({ label, value, note, tone = "plain" }: { label: string; value: string; note: string; tone?: "plain" | "good" | "warn" }) {
  const noteColor = tone === "good" ? "text-brand" : tone === "warn" ? "text-warn" : "text-ink-soft";
  return (
    <div className={`flex flex-col gap-0.5 rounded-2xl border bg-white px-4 py-3.5 shadow-card ${tone === "warn" ? "border-note-line" : "border-line"}`}>
      <span className="text-sm text-ink-soft">{label}</span>
      <span className="text-2xl font-bold tracking-tight tabular">{value}</span>
      <span className={`text-[13px] leading-snug font-medium ${noteColor}`}>{note}</span>
    </div>
  );
}

function incomeDetail(file: DeskFile, t: ReturnType<typeof useLanguage>["t"]) {
  if (!file.income) return t("deskIncomeNone");
  return file.income.trust ? t(`deskTrust.${file.income.trust}` as MessageKey) : t("deskIncomePhotos");
}

function requestsDetail(file: DeskFile, t: ReturnType<typeof useLanguage>["t"]) {
  const open = file.requests.filter((r) => r.status === "open").length;
  if (!file.requests.length) return t("deskNoRequests");
  if (open) return open === 1 ? t("deskOpenRequest1") : t("deskOpenRequests", { n: String(open) });
  return file.status === "reply_received" ? t("deskAllAnsweredNew") : t("deskAllAnswered");
}

function RequestsBody({ file, date }: { file: DeskFile; date: (iso: string) => string }) {
  const { t } = useLanguage();
  return (
    <>
      {!file.requests.length ? (
        <p className="text-ink-soft">{t("deskNoRequests")}</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {file.requests.map((r) => (
            <li key={r.id} className="flex flex-col gap-1.5 rounded-xl border border-line p-3.5">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{r.documentLabel ?? t("deskAskQuestion")}</span>
                {r.status === "open" ? <Badge tone="warn">{t("deskWaitingReply")}</Badge> : <Badge tone="brand">{t("deskAnswered", { date: date(r.answeredAt!) })}</Badge>}
              </span>
              <span className="text-sm text-ink-soft">
                {t("deskRoundN", { n: String(r.round) })} · {t("deskAskedOn", { date: date(r.askedAt) })}
              </span>
              {r.note && <p className="text-ink-soft">{t("deskYouWrote", { note: r.note })}</p>}
              {(r.replyText || r.replyDocumentId) && (
                <div className="flex flex-col gap-1 rounded-lg bg-brand-tint px-3 py-2">
                  {r.replyText && <p>“{r.replyText}”</p>}
                  {r.replyDocumentId && (
                    <a href={`/api/desk/files/${file.id}/documents/${r.replyDocumentId}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 self-start font-semibold text-brand hover:underline">
                      {t("deskReplyDocument")}
                      <Icon d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" className="size-4" />
                    </a>
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

function IncomeBody({ file }: { file: DeskFile }) {
  const { t } = useLanguage();
  const income = file.income;
  if (!income) return <p className="text-ink-soft">{t("deskIncomeNone")}</p>;
  const facts: [MessageKey, string][] = [
    ["deskMonthly", income.monthlyIncome === null ? "–" : rupees(income.monthlyIncome)],
    ["deskWeakest", income.weakestMonth ? rupees(income.weakestMonth.income) : "–"],
    ["deskMoneyOut", income.moneyOut === null ? "–" : rupees(income.moneyOut)],
    ["deskSafeInstalment", income.safeInstalment === null ? "–" : rupees(income.safeInstalment)],
    ["deskSafeLoan", income.safeLoanAmount === null ? "–" : rupees(income.safeLoanAmount)],
    ["deskPayers", String(income.payers)],
  ];
  const tone = { ok: ["M5 12.5l4.5 4.5L19 7.5", "text-brand"], warn: ["M12 8v5M12 16.5v.5", "text-warn"], bad: ["M6 6l12 12M18 6L6 18", "text-danger"], info: ["M12 11v5M12 7.5v.5", "text-ink-soft"] } as const;
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {facts.map(([key, value]) => (
          <div key={key} className="flex flex-col rounded-xl bg-paper px-3 py-2.5">
            <dt className="text-sm text-ink-soft">{t(key)}</dt>
            <dd className="text-lg font-semibold tabular">{value}</dd>
          </div>
        ))}
      </dl>
      {income.reasons.length > 0 && (
        <ul className="flex flex-col gap-2">
          {income.reasons.map((r) => (
            <li key={r.id} className="flex items-start gap-2">
              <Icon d={tone[r.tone][0]} className={`mt-0.5 size-[18px] shrink-0 ${tone[r.tone][1]}`} />
              <span className={r.tone === "bad" ? "text-danger-dark" : ""}>{r.text.en}</span>
            </li>
          ))}
        </ul>
      )}
      {!income.reasons.some((r) => r.id === "not_profit") && <p className="rounded-xl border border-note-line bg-note px-3 py-2 text-sm">{t("deskIncomeWarning")}</p>}
      {file.incomeStory && <IncomeStory story={file.incomeStory} />}
    </div>
  );
}

const STRENGTH_STYLE = { strong: "bg-brand text-white", medium: "bg-brand-soft text-brand", weak: "bg-ink/[0.06] text-ink-soft" } as const;

/** The income detective's story, as the applicant approved it: in English, each point with its proof. */
function IncomeStory({ story }: { story: NonNullable<DeskFile["incomeStory"]> }) {
  const { t } = useLanguage();
  const proof = (lines: string[]) =>
    lines.length > 0 && (
      <ul className="mt-1 flex flex-col gap-0.5 text-sm text-ink-soft tabular">
        {lines.map((line, i) => (
          <li key={i}>↳ {line}</li>
        ))}
      </ul>
    );
  return (
    <section className="flex flex-col gap-3 border-t border-line pt-4" lang="en">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">{t("deskStoryTitle")}</h3>
        <span className="rounded-full bg-ink/[0.06] px-2.5 py-0.5 text-[13px] font-semibold text-ink-soft">AI</span>
      </div>
      <p className="font-medium">{story.summary.en}</p>
      <ul className="flex flex-col gap-3">
        {story.points.map((p, i) => (
          <li key={i}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <span className="min-w-0 flex-1">{p.claim.en}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap ${STRENGTH_STYLE[p.strength]}`}>{t(`teamStrength.${p.strength}` as MessageKey)}</span>
            </div>
            {proof(p.proof)}
          </li>
        ))}
      </ul>
      {story.concerns.length > 0 && (
        <div className="rounded-xl border border-note-line bg-note p-3">
          <h4 className="font-semibold text-warn">{t("deskStoryConcerns")}</h4>
          <ul className="mt-1 flex flex-col gap-2">
            {story.concerns.map((c, i) => (
              <li key={i}>
                {c.text.en}
                {proof(c.proof)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {story.answers.length > 0 && (
        <div>
          <h4 className="font-semibold">{t("deskStoryAnswers")}</h4>
          <dl className="mt-1 flex flex-col gap-2">
            {story.answers.map((a, i) => (
              <div key={i}>
                <dt className="text-sm text-ink-soft">{a.question.en}</dt>
                <dd>{a.answer}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <p className="text-sm text-ink-soft">{t("deskStoryBy")}</p>
    </section>
  );
}

function DocumentsBody({ file }: { file: DeskFile }) {
  const { t } = useLanguage();
  if (!file.documents.length) return <p className="text-ink-soft">{t("deskNoDocuments")}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {file.documents.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line px-3.5 py-2.5">
          <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
            <Icon d="M7 3h7l5 5v13H7zM14 3v5h5" className="size-[18px]" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-medium">{d.label}</span>
            {(d.aadhaar || d.nameCheck === "matched") && (
              <span className="text-sm text-ink-soft">
                {d.aadhaar}
                {d.aadhaar && d.nameCheck === "matched" ? " · " : ""}
                {d.nameCheck === "matched" && <span className="font-medium text-brand">{t("deskNameMatched")}</span>}
              </span>
            )}
          </span>
          <a
            href={`/api/desk/files/${file.id}/documents/${d.id}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-semibold text-brand transition-colors hover:border-brand/40 hover:bg-brand-tint"
          >
            {t("deskDocumentView")}
            <Icon d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" className="size-3.5" />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Everything the applicant approved, section by section. Missing answers in red. */
function SectionsBody({ file }: { file: DeskFile }) {
  return (
    <div className="flex flex-col gap-5">
      {file.sections.map((section) => (
        <div key={section.id} className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold tracking-wide text-ink-soft uppercase">{section.title.en}</h3>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
            {section.fields.map((f, i) => (
              <div key={i} className="flex flex-col border-b border-line pb-2">
                <dt className="text-sm text-ink-soft">{f.label.en}</dt>
                <dd className={f.note === "missing" ? "font-medium text-danger-dark" : ""}>{f.value.en}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

function Timeline({ file }: { file: DeskFile }) {
  const { t, language } = useLanguage();
  return (
    <ol className="relative ml-1.5 flex flex-col gap-3 border-l-2 border-line pl-5">
      {file.timeline.map((s) => (
        <li key={s.id} className="relative flex flex-col">
          <span aria-hidden className="absolute top-1.5 -left-[27px] size-3 rounded-full border-2 border-white bg-brand ring-1 ring-brand/30" />
          <span className="font-medium">{t(`deskStep.${s.type}` as MessageKey)}</span>
          <time dateTime={s.at} className="text-sm text-ink-soft">
            {new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: "medium", timeStyle: "short" }).format(new Date(s.at))}
          </time>
        </li>
      ))}
    </ol>
  );
}

function Repayment({ file, busy, act }: { file: DeskFile; busy: boolean; act: Act }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-card">
      <h3 className="font-semibold">{t("deskRepaymentTitle")}</h3>
      {file.repayment.records.map((r) => (
        <p key={r.months} className="flex items-center justify-between gap-2">
          <span>{t("deskRepaymentAt", { months: String(r.months) })}</span>
          <Badge tone={r.outcome === "on_time" ? "brand" : "warn"}>{r.outcome === "on_time" ? t("deskOnTime") : t("deskLate")}</Badge>
        </p>
      ))}
      {!file.repayment.consent ? (
        <p className="text-ink-soft">{t("deskRepaymentNoConsent")}</p>
      ) : file.repayment.due.length === 0 ? (
        <p className="text-ink-soft">{t("deskRepaymentNothingDue")}</p>
      ) : (
        file.repayment.due.map((months) => (
          <div key={months} className="flex flex-wrap items-center gap-2">
            <span className="w-full font-medium">{t("deskRepaymentAt", { months: String(months) })}</span>
            <Button className="flex-1" size="sm" disabled={busy} onClick={() => act("repayment", { months, outcome: "on_time" }, "deskDone.repayment")}>
              {t("deskOnTime")}
            </Button>
            <Button className="flex-1" size="sm" variant="secondary" disabled={busy} onClick={() => act("repayment", { months, outcome: "late" }, "deskDone.repayment")}>
              {t("deskLate")}
            </Button>
          </div>
        ))
      )}
    </div>
  );
}

function RejectForm({ busy, onReject, onCancel }: { busy: boolean; onReject: (body: unknown) => Promise<boolean>; onCancel: () => void }) {
  const { t } = useLanguage();
  const [reason, setReason] = useState<string>(REJECTION_REASONS[0]);
  const [note, setNote] = useState("");
  return (
    <>
      <p className="font-semibold">{t("deskRejectTitle")}</p>
      <Field label={t("deskRejectReason")}>
        <Select value={reason} onChange={setReason} title={t("deskRejectReason")} options={REJECTION_REASONS.map((r) => ({ value: r, label: t(`reason.${r}` as MessageKey) }))} />
      </Field>
      <Field label={t("deskRejectNote")}>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000} className={`${inputClass} resize-y py-2.5`} />
      </Field>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button size="md" className="w-auto" variant="danger" disabled={busy} onClick={() => onReject({ decision: "reject", reason, note: note.trim() || undefined })}>
          {t("deskConfirmReject")}
        </Button>
        <Button size="md" className="w-auto" variant="secondary" onClick={onCancel}>
          {t("cancel")}
        </Button>
      </div>
    </>
  );
}

function AskForm({ busy, onAsk, onCancel }: { busy: boolean; onAsk: (items: unknown[]) => Promise<boolean>; onCancel: () => void }) {
  const { t } = useLanguage();
  const empty: AskRow = { kind: "document", documentKind: "business_proof", note: "" };
  const [rows, setRows] = useState<AskRow[]>([empty]);
  const update = (i: number, patch: Partial<AskRow>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const valid = rows.every((r) => r.kind === "document" || r.note.trim());

  async function send() {
    const ok = await onAsk(rows.map((r) => (r.kind === "document" ? { kind: "document", documentKind: r.documentKind, note: r.note.trim() || undefined } : { kind: "question", note: r.note.trim() })));
    if (ok) setRows([empty]);
  }

  return (
    <>
      <div className="flex flex-col gap-0.5">
        <p className="font-semibold">{t("deskAskTitle")}</p>
        <p className="text-sm text-ink-soft">{t("deskAskNoteHint")}</p>
      </div>
      {rows.map((row, i) => (
        <div key={i} className="flex flex-col gap-3 rounded-xl border border-line bg-paper/60 p-3.5">
          <div className="flex items-center gap-2">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand">{i + 1}</span>
            <Segmented
              size="sm"
              className="flex-1"
              value={row.kind}
              onChange={(kind) => update(i, { kind })}
              options={[
                { value: "document", label: t("deskAskDocument") },
                { value: "question", label: t("deskAskQuestion") },
              ]}
            />
            {rows.length > 1 && (
              <button
                type="button"
                aria-label={t("cancel")}
                onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-white hover:text-danger"
              >
                <Icon d="M6 6l12 12M18 6L6 18" className="size-[18px]" />
              </button>
            )}
          </div>
          {row.kind === "document" && (
            <Field label={t("deskAskKind")}>
              <Select size="sm" value={row.documentKind} onChange={(documentKind) => update(i, { documentKind })} title={t("deskAskKind")} options={DOCUMENT_KINDS.map((k) => ({ value: k, label: DOCUMENT_LABELS[k] }))} />
            </Field>
          )}
          <Field label={t("deskAskNote")}>
            <textarea value={row.note} onChange={(e) => update(i, { note: e.target.value })} rows={2} maxLength={500} className={`${inputClass} resize-y bg-white py-2.5`} />
          </Field>
        </div>
      ))}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button size="md" className="w-auto" disabled={busy || !valid} onClick={send}>
          {t("deskAskSend")}
        </Button>
        <Button variant="secondary" size="md" className="w-auto" disabled={rows.length >= 10} onClick={() => setRows((rs) => [...rs, empty])}>
          + {t("deskAskAdd")}
        </Button>
        <Button variant="ghost" size="md" className="w-auto" onClick={onCancel}>
          {t("cancel")}
        </Button>
      </div>
    </>
  );
}

function AmountDateForm({ button, start, busy, noAmount, fixedAmount, onSave }: { button: string; start: number | null; busy: boolean; noAmount?: boolean; fixedAmount?: boolean; onSave: (amount: number, on: string) => Promise<boolean> }) {
  const { t } = useLanguage();
  const [amount, setAmount] = useState(start ? String(start) : "");
  const [on, setOn] = useState(today());
  const value = Number(amount.replace(/[^\d]/g, ""));
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        {!noAmount && (
          <Field label={t("deskAmountLabel")}>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-soft">₹</span>
              <input readOnly={fixedAmount} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputClass} pl-8 tabular`} />
            </div>
          </Field>
        )}
        <Field label={t("deskDateLabel")}>
          <DatePicker value={on} max={today()} onChange={setOn} aria-label={t("deskDateLabel")} />
        </Field>
      </div>
      <Button size="md" className="w-auto self-start" disabled={busy || (!noAmount && !value) || !on} onClick={() => onSave(value, on)}>
        {button}
      </Button>
    </>
  );
}

/** The side menu's part for one file: its parts, like the applicant's steps. A dot marks what needs a look. */
function FileMenu({ sections, section, onOpen }: { sections: SectionItem[]; section: Section; onOpen: (id: Section) => void }) {
  const { t } = useLanguage();
  return (
    <section aria-labelledby="side-file" className="flex flex-col gap-1">
      <h2 id="side-file" className="px-3 pb-1 text-xs font-semibold tracking-wide text-ink-soft uppercase">
        {t("deskSecMenu")}
      </h2>
      {sections.map((x) => {
        const on = x.id === section;
        return (
          <button
            key={x.id}
            type="button"
            aria-current={on ? "true" : undefined}
            onClick={() => onOpen(x.id)}
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-1.5 text-left transition-colors ${on ? "bg-brand-soft text-brand" : "text-ink-soft hover:bg-paper hover:text-ink"}`}
          >
            <Icon d={x.icon} className="size-5 shrink-0" />
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className={`text-[15px] ${on ? "font-semibold" : "text-ink"}`}>{x.label}</span>
              <span className="truncate text-xs text-ink-soft">{x.detail}</span>
            </span>
            {x.flag && !on && <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-danger" />}
          </button>
        );
      })}
    </section>
  );
}
