"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button, buttonClass, Card, ErrorText, Notice, Spinner } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, ApiError, getMe, type Text } from "@/lib/api";
import { AadhaarCover } from "@/components/aadhaar-cover";
import { NeverGiveUp } from "@/components/never-give-up";
import { COVERABLE, uploadDocument } from "@/lib/documents-api";
import { rupees, type ApplicantRequest, type ApplicantStatus } from "@/lib/desk-api";
import { errorKey } from "@/lib/errors";

type Sent = Extract<ApplicantStatus, { sent: true }>;

class WrongCode extends Error {}

/**
 * Where the applicant's file is (Phase 4), once sent: each step at the bank or scheme office, what they ask for and
 * the reply, the decision, and the choice to share repayment. Shown on the home screen. Sending is on the review page
 * (SendFile below).
 */
export function ApplicationStatus({ applicationId }: { applicationId: string }) {
  const { t, language } = useLanguage();
  const [status, setStatus] = useState<ApplicantStatus | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setStatus(await api<ApplicantStatus>(`/applications/${applicationId}/status`));
    } catch (e) {
      setError(errorKey(e));
    }
  }, [applicationId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await load();
    } catch (e) {
      setError(errorKey(e));
    } finally {
      setBusy(false);
    }
  }

  if (!status) return error ? <ErrorText>{t(error)}</ErrorText> : null;
  if (!status.sent) return null;

  const name = status.organisation?.name ?? "Saathi";
  const date = (iso: string) => new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: "medium" }).format(new Date(iso));
  const itemText = (r: ApplicantRequest | null) => (r?.document ? r.document[language] : r ? t("statusQuestion") : "");

  function stepText(step: Sent["steps"][number]): string {
    const d = step.details ?? {};
    const key = `step.${step.type}` as MessageKey;
    switch (step.type) {
      case "loan.given":
      case "subsidy.approved":
        return t(key, { amount: typeof d.amount === "number" ? rupees(d.amount) : "" });
      case "repayment.recorded":
        return t(key, { months: String(d.months ?? ""), outcome: t(`outcome.${String(d.outcome)}` as MessageKey) });
      case "request.asked":
      case "request.answered":
        return t(key, { item: itemText(step.request) });
      default:
        return t(key, { name });
    }
  }

  return (
    <Card className="flex flex-col gap-4 border-brand">
      <h2 className="text-lg font-semibold">{t("statusTitle")}</h2>
      <p className="rounded-xl border border-brand/15 bg-brand-tint px-4 py-3 font-medium">{t(status.status === "approved" && status.desk === "lender" ? "offerPreparing" : `statusNow.${status.status}` as MessageKey, { name })}</p>

      {status.offer && <Link className={buttonClass(status.status === "offer_pending" ? "primary" : "secondary")} href="/apply/offer">
        {t(status.status === "offer_pending" ? "offerReview" : "offerView")}
      </Link>}

      {status.status === "rejected" && (
        <div className="flex flex-col gap-2 rounded-xl border border-note-line bg-note px-4 py-3">
          {status.decision.rejectionReason && <p>{t("statusRejectReason", { reason: t(`rejectReason.${status.decision.rejectionReason}` as MessageKey) })}</p>}
          {status.decision.rejectionNote && <p className="text-ink-soft">{t("statusRejectNote", { note: status.decision.rejectionNote })}</p>}
          <p>{t("statusRejectNext")}</p>
        </div>
      )}

      {status.openRequests.map((request) => (
        <RequestReply key={request.id} applicationId={applicationId} request={request} orgName={name} onDone={load} />
      ))}

      <NeverGiveUp applicationId={applicationId} version={`${status.status}:${status.steps.length}`} requests={status.openRequests} />

      <ol className="flex flex-col gap-0 border-l-2 border-brand pl-4">
        {status.steps.map((step) => (
          <li key={step.id} className="relative py-2">
            <span className="absolute top-3.5 -left-[1.4rem] h-3 w-3 rounded-full bg-brand" aria-hidden />
            <span className="block">{stepText(step)}</span>
            <time dateTime={step.at} className="text-sm text-ink-soft">
              {date(step.at)}
            </time>
          </li>
        ))}
      </ol>

      {(status.status === "loan_given" || status.status === "subsidy_released" || status.status === "approved" || status.status === "subsidy_approved") && (
        <div className="flex flex-col gap-2 rounded-lg border border-line p-4">
          <h3 className="font-semibold">{t("statusRepayTitle")}</h3>
          <p className="text-ink-soft">{t("statusRepayBody", { name })}</p>
          <p className="text-sm">{status.repaymentConsent.given ? t("statusRepayGiven") : t("statusRepayNotGiven")}</p>
          <Button
            variant={status.repaymentConsent.given ? "secondary" : "primary"}
            disabled={busy}
            onClick={() => run(() => api(`/applications/${applicationId}/repayment-consent`, { method: "PUT", body: { given: !status.repaymentConsent.given } }))}
          >
            {status.repaymentConsent.given ? t("statusRepayNo") : t("statusRepayYes")}
          </Button>
        </div>
      )}
      <ErrorText>{error && t(error)}</ErrorText>
    </Card>
  );
}

/**
 * The last step: send the approved file to the bank branch or scheme office. A helper sends only with the applicant's
 * yes to this send: a code sent to the applicant's phone.
 */
export function SendFile({ applicationId, onSent, bare = false }: { applicationId: string; onSent: () => void; bare?: boolean }) {
  const { t } = useLanguage();
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [helping, setHelping] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [code, setCode] = useState("");

  useEffect(() => {
    getMe()
      .then((me) => setHelping(me?.user.actingBy?.as === "helper"))
      .catch(() => undefined);
  }, []);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof WrongCode ? "wrongCode" : errorKey(e));
    } finally {
      setBusy(false);
    }
  }

  // bare: only the controls, for the bar at the bottom of the Send screen (which explains the step itself).
  const Frame = bare ? BareFrame : CardFrame;
  return (
    <Frame>
      {!bare && <h2 className="text-lg font-semibold">{t("statusSendTitle")}</h2>}
      {(!bare || helping) && <p className="text-ink-soft">{t(helping ? "statusHelperSendBody" : "statusSendBody")}</p>}
      {helping && !codeSent ? (
        <Button
          disabled={busy}
          onClick={() =>
            run(async () => {
              const res = await api<{ sent: boolean; devCode?: string }>(`/applications/${applicationId}/file/send-code`, { method: "POST" });
              setCodeSent(true);
              setDevCode(res.devCode ?? null);
            })
          }
        >
          {t("statusHelperGetCode")}
        </Button>
      ) : (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void run(async () => {
              try {
                await api(`/applications/${applicationId}/file/send`, { method: "POST", body: helping ? { code } : {} });
              } catch (e) {
                if (e instanceof ApiError && e.status === 401) throw new WrongCode();
                throw e;
              }
              onSent();
            });
          }}
        >
          {helping && (
            <>
              <p className="text-ink-soft">{t("statusHelperCodeSent")}</p>
              {devCode && <p className="rounded-xl border border-note-line bg-note px-3 py-2 text-sm">{t("devCode", { code: devCode })}</p>}
              <label className="flex flex-col gap-1">
                {t("codeLabel")}
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  disabled={busy}
                  className="field text-lg"
                />
              </label>
            </>
          )}
          <Button type="submit" disabled={busy || (helping && code.trim().length < 6)}>
            {t("statusSend")}
          </Button>
        </form>
      )}
      <ErrorText>{error && t(error)}</ErrorText>
    </Frame>
  );
}

const CardFrame = ({ children }: { children: React.ReactNode }) => <Card className="flex flex-col gap-3 border-brand">{children}</Card>;
const BareFrame = ({ children }: { children: React.ReactNode }) => <div className="flex flex-col gap-2">{children}</div>;

/** One thing the bank or office asked for: a document (checked like any other) or an answer in words. */
function RequestReply({ applicationId, request, orgName, onDone }: { applicationId: string; request: ApplicantRequest; orgName: string; onDone: () => Promise<void> }) {
  const { t, language } = useLanguage();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [rejected, setRejected] = useState<Text | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  // An Aadhaar photo is covered on the phone (first 8 digits) before it is sent.
  const [covering, setCovering] = useState<File | null>(null);

  async function reply(body: { text?: string; documentId?: string }) {
    await api(`/applications/${applicationId}/requests/${request.id}/reply`, { method: "POST", body });
    await onDone();
  }

  async function onFile(fileList: FileList | null) {
    const picked = fileList?.[0];
    if (!picked || !request.documentKind) return;
    if (request.documentKind === "aadhaar" && COVERABLE.includes(picked.type)) return setCovering(picked);
    await sendDocument(picked, picked.name, false);
  }

  async function sendDocument(file: Blob, name: string, masked: boolean) {
    if (!request.documentKind) return;
    setBusy(true);
    setError(null);
    setRejected(null);
    try {
      const result = await uploadDocument(applicationId, request.documentKind, file, name, { masked });
      if (!result.accepted || !result.document) return setRejected(result.reason);
      await reply({ documentId: result.document.id, text: text.trim() || undefined });
    } catch (e) {
      setError(errorKey(e));
    } finally {
      setBusy(false);
    }
  }

  async function sendText() {
    setBusy(true);
    setError(null);
    try {
      await reply({ text: text.trim() });
    } catch (e) {
      setError(errorKey(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-brand/40 bg-white p-4 shadow-card ring-2 ring-brand/10">
      <h3 className="font-semibold">{t("statusAskedTitle", { name: orgName })}</h3>
      <p className="text-lg">{request.document ? request.document[language] : t("statusQuestion")}</p>
      {request.note && <p className="text-ink-soft">{t("statusOfficerNote", { note: request.note })}</p>}
      <label className="flex flex-col gap-1.5 text-[15px] font-semibold">
        {request.kind === "document" ? t("statusAddMessage") : t("statusAnswerLabel")}
        <textarea
          value={text}
          maxLength={1000}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          className="field py-2.5 text-lg"
        />
      </label>
      {covering && (
        <AadhaarCover
          photo={covering}
          onCancel={() => setCovering(null)}
          onSend={(covered) => (setCovering(null), void sendDocument(covered, covering.name.replace(/\.\w+$/, "") + ".jpg", true))}
        />
      )}
      {covering ? null : request.kind === "document" ? (
        <label className={`${buttonClass("primary")} cursor-pointer has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/30 ${busy ? "pointer-events-none opacity-60" : ""}`}>
          {busy && <Spinner />}
          {busy ? t("statusUploading") : t("statusAddPhoto")}
          <input type="file" accept="image/*,application/pdf" capture="environment" className="sr-only" disabled={busy} onChange={(e) => onFile(e.target.files)} />
        </label>
      ) : (
        <Button disabled={busy || !text.trim()} onClick={sendText}>
          {t("statusSendAnswer")}
        </Button>
      )}
      {rejected && (
        <Notice tone="danger" role="alert">
          <p>
            {t("statusDocNotAccepted")} {rejected[language]}
          </p>
        </Notice>
      )}
      <ErrorText>{error && t(error)}</ErrorText>
    </div>
  );
}
