"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnswerInput, CHIP } from "@/components/answer";
import { MicButton, ReadAloudToggle, SpeakButton, useSpeech } from "@/components/voice";
import { AppShell, Icon, ShellMessage } from "@/components/app-shell";
import { plainText, RichText } from "@/components/rich-text";
import { Button, ErrorText } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import type { MessageKey } from "@/i18n/messages";
import { api, ApiError, apiStream, getMe, rupees, type ApplicationView, type LenderType } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { loadJourney, STEPS, type JourneyStep } from "@/lib/journey";
import { nextScreen } from "@/lib/routing";

/** The interview: Saathi asks, the applicant taps or types. */
export default function ApplyPage() {
  const router = useRouter();
  const { t, language, ready } = useLanguage();
  const [view, setView] = useState<ApplicationView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [message, setMessage] = useState("");
  // What the applicant just sent, shown at once while Saathi answers.
  const [sending, setSending] = useState<string | null>(null);
  // Saathi's reply while it is still being written.
  const [reply, setReply] = useState("");
  const scrolled = useRef(false);
  const speech = useSpeech(language);
  // Once the questions are done this page is the chat with Saathi; the button below says where the applicant goes next.
  const [next, setNext] = useState<JourneyStep | null | undefined>(undefined);
  const questionsDone = !!view && view.application.stage !== "interview";

  useEffect(() => {
    if (!questionsDone) return;
    loadJourney()
      .then((j) => setNext(j.next))
      .catch(() => setNext(null));
  }, [questionsDone]);

  useEffect(() => {
    getMe()
      .then(async (me) => {
        if (!me) return router.replace("/");
        if (nextScreen(me) !== "/home") return router.replace(nextScreen(me));
        // Opens the current application, or starts one (Saathi greets and asks the first question).
        setView(await api<ApplicationView>("/applications", { method: "POST" }));
      })
      .catch((e) => setError(errorKey(e)));
  }, [router]);

  // Keeps the newest message just above the bar at the bottom, also when the bar changes height with the question.
  useEffect(() => {
    if (!view) return;
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: scrolled.current && !reply ? "smooth" : "instant" });
    scrolled.current = true;
  }, [view, sending, reply, error]);

  async function run(action: () => Promise<ApplicationView | void>, said?: string) {
    setBusy(true);
    setSending(said ?? null);
    setError(null);
    try {
      const next = await action();
      if (next) setView(next);
      return true;
    } catch (e) {
      setError(e instanceof ApiError && e.status === 400 ? "badAnswer" : errorKey(e));
      return false;
    } finally {
      setSending(null);
      setReply("");
      setBusy(false);
    }
  }

  if (!view || !ready) return <ShellMessage tab="ask">{error && <ErrorText>{t(error)}</ErrorText>}</ShellMessage>;

  const id = view.application.id;
  // How a tapped or typed answer reads in the conversation.
  const asSaid = (value: string | number) => {
    if (value === "not_sure") return t("notSure");
    if (view.question!.kind === "loans") return undefined;
    const option = view.question!.options?.find((o) => o.value === value);
    if (option) return option.label[language];
    return typeof value === "number" && view.question!.unit === "rupees" ? rupees(value) : String(value);
  };
  const answer = (value: string | number) =>
    run(() => apiStream<ApplicationView>(`/applications/${id}/answer/stream`, { fact: view.question!.key, value }, setReply), asSaid(value));
  // Only for a question a scheme needs: it isn't asked again, and the results screen offers it later.
  const notSure = () => answer("not_sure");
  const addLoan = (loan: { lenderType: LenderType; amount: number; ratePercent: number; ratePeriod: "month" | "year" }) =>
    run(async () => {
      const { loans } = await api<{ loans: ApplicationView["loans"] }>(`/applications/${id}/loans`, { method: "POST", body: loan });
      setView({ ...view, loans });
    });
  const removeLoan = (loanId: string) =>
    run(async () => {
      const { loans } = await api<{ loans: ApplicationView["loans"] }>(`/applications/${id}/loans/${loanId}`, { method: "DELETE" });
      setView({ ...view, loans });
    });
  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = message.trim();
    if (!text || busy) return;
    setMessage("");
    // For a typed question the message box is the answer box: a number, or words that aren't a question back to Saathi.
    const digits = text.replace(/[,\s₹]/g, "");
    const value = typing?.kind === "number" ? (/^\d+(\.\d+)?$/.test(digits) ? Number(digits) : null) : typing && !text.endsWith("?") ? text.slice(0, 500) : null;
    const sent =
      value !== null
        ? await answer(value)
        : await run(() => apiStream<ApplicationView>(`/applications/${id}/message/stream`, { text }, setReply), text);
    // A message that didn't go goes back in the box.
    if (!sent) setMessage((typed) => typed || text);
  };

  const { answered, left } = view.progress;
  const done = view.application.stage !== "interview";

  const asking = !done && view.question;
  // A question answered in words or digits, when there is a message box to answer it in.
  const typing = view.agentMode === "claude" && asking && !["loan_amount", "funding_deadline"].includes(asking.key) && !asking.options && asking.kind !== "loans" ? asking : null;
  const action = (
    <>
      <ErrorText>{error && t(error)}</ErrorText>
      {asking && (
        <section aria-label={view.question!.question[language]} className="flex max-h-[55dvh] flex-col gap-2 overflow-y-auto">
          {/* Keyed by question, so a typed or picked value never carries over to the next question. */}
          {typing ? (
            typing.hint && <p className="text-sm text-ink-soft">{typing.hint[language]}</p>
          ) : (
            <AnswerInput key={view.question!.key} question={view.question!} busy={busy} onAnswer={answer} loans={view.loans} onAddLoan={addLoan} onRemoveLoan={removeLoan} />
          )}
          {view.question!.canSkip && (
            <button type="button" disabled={busy} onClick={notSure} className={`${CHIP} !border-line !text-ink-soft`}>
              {t("notSure")}
            </button>
          )}
        </section>
      )}
      {/* Questions done: this is the chat with Saathi; the button says where the applicant goes next. */}
      {done && next !== undefined && (
        <Button onClick={() => router.push(next?.href ?? "/home")}>
          {next ? `${t("journeyContinue")}: ${t(`journey.${next.id}` as MessageKey)}` : t("journeyToHome")}
        </Button>
      )}
      {view.agentMode === "claude" && (
        <form onSubmit={send} className="flex gap-2">
          <MicButton onText={(text) => setMessage(text)} disabled={busy} />
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={typing ? (typing.unit === "rupees" ? "₹" : t("typeAnswer")) : t("typeMessage")}
            inputMode={typing?.kind === "number" ? "numeric" : "text"}
            maxLength={1000}
            enterKeyHint="send"
            aria-label={typing ? typing.question[language] : t("typeMessage")}
            className="field min-w-0 rounded-full bg-paper px-4 focus:bg-white"
          />
          <button
            type="submit"
            disabled={busy || !message.trim()}
            aria-label={t("send")}
            className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand text-white shadow-card transition-[background-color,transform,opacity] hover:bg-brand-dark active:scale-95 disabled:opacity-35 disabled:shadow-none"
          >
            <Icon d="M4 12l16-8-6 16-3-7z" />
          </button>
        </form>
      )}
    </>
  );

  const mine = "max-w-[85%] lg:max-w-[70%] self-end whitespace-pre-line rounded-[20px] rounded-br-md bg-brand px-4 py-2.5 text-white shadow-card";
  const theirs = "rounded-[20px] rounded-bl-md border border-line/70 bg-white px-4 py-3 shadow-card";

  return (
    <AppShell
      title={t("tabAsk")}
      tab="ask"
      progress={done ? undefined : { n: 1, total: STEPS.length, detail: t("progress", { answered: String(answered), left: String(left) }) }}
      headerAction={<ReadAloudToggle latest={latestAgentMessage(view.messages)} speech={speech} />}
      action={action}
      actionLayout="composer"
    >
      {/* A short conversation sits at the bottom, next to where the applicant answers. */}
      <ol className="mt-auto flex flex-col gap-3" aria-live="polite">
        {view.messages.map((m) =>
          m.role === "agent" ? (
            <li key={m.id} className="flex max-w-[92%] items-end gap-1 self-start lg:max-w-[78%]">
              <div className={theirs}>
                <span className="sr-only">{t("saathiSays")}: </span>
                <RichText text={m.text} />
              </div>
              <SpeakButton id={String(m.id)} text={plainText(m.text)} speech={speech} />
            </li>
          ) : (
            <li key={m.id} className={mine}>
              <span className="sr-only">{t("youSay")}: </span>
              {m.text}
            </li>
          ),
        )}
        {sending && <li className={`${mine} animate-pop-in`}>{sending}</li>}
        {/* Hidden from screen readers, which hear the whole message once it is done. */}
        {reply && (
          <li aria-hidden className={`max-w-[88%] self-start ${theirs}`}>
            <RichText text={reply} />
          </li>
        )}
        {busy && !reply && (
          <li role="status" className={`flex gap-1 self-start !py-4 ${theirs}`}>
            <span className="sr-only">{t("thinking")}</span>
            {[0, 150, 300].map((delay) => (
              <span key={delay} aria-hidden style={{ animationDelay: `${delay}ms` }} className="size-2 animate-bounce rounded-full bg-brand/50" />
            ))}
          </li>
        )}
      </ol>
    </AppShell>
  );
}

/** The newest message from Saathi, for reading aloud as it arrives. */
function latestAgentMessage(messages: ApplicationView["messages"]) {
  const last = [...messages].reverse().find((m) => m.role === "agent");
  return last ? { id: String(last.id), text: plainText(last.text) } : null;
}
