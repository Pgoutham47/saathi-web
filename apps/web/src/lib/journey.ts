"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { MessageKey } from "@/i18n/messages";
import { api, getMe, type ApplicationView } from "./api";
import type { DocumentsView, FileView } from "./documents-api";
import { errorKey } from "./errors";
import { nextScreen } from "./routing";

/**
 * The applicant's path, one step after another:
 * answer the questions → choose → prove income → documents → check and approve → send.
 * Each page belongs to one step. A later step stays locked until the ones before it are done, and once the file is
 * sent nothing can change (only the bank's or office's requests are answered, on the home screen).
 */
export const STEPS = [
  { id: "questions", href: "/apply" },
  { id: "choose", href: "/apply/results" },
  { id: "income", href: "/apply/income" },
  { id: "documents", href: "/apply/documents" },
  { id: "approve", href: "/apply/review" },
  { id: "send", href: "/apply/send" },
] as const;

export type StepId = (typeof STEPS)[number]["id"];

/** done; now: the step to do next; optional: can be done any time but doesn't hold the next steps back; locked. */
export type StepState = "done" | "now" | "optional" | "locked";

export interface JourneyStep {
  id: StepId;
  href: string;
  number: number;
  state: StepState;
}

export interface Journey {
  application: ApplicationView | null;
  steps: JourneyStep[];
  /** The step to do next (null once sent). */
  next: JourneyStep | null;
  sent: boolean;
  missingDocument: DocumentsView["checklist"][number] | null;
}

export interface JourneyFacts {
  application: ApplicationView | null;
  /** Only once a scheme or the bank loan is chosen. */
  documents: DocumentsView | null;
  file: FileView | null;
}

/** Works out each step's state. Pure, so it is the same everywhere. */
export function journeyFrom({ application, documents, file }: JourneyFacts): Journey {
  const stage = application?.application.stage;
  const sent = !!file?.sentAt;
  const incomeRequired = !!documents?.checklist.some((c) => c.status === "income_step" && c.required);
  const done: Record<StepId, boolean> = {
    questions: !!stage && stage !== "interview",
    choose: stage === "chosen",
    income: !!file?.incomeAdded,
    documents: !!file && file.missing.length === 0,
    approve: sent || !!file?.approval?.current,
    send: sent,
  };
  // Income proof is optional for some paths: then it never holds the next steps back.
  const optional: Partial<Record<StepId, boolean>> = { income: done.choose && !incomeRequired };

  let reachedNow = false;
  const steps = STEPS.map((s, i): JourneyStep => {
    let state: StepState;
    if (done[s.id]) state = "done";
    // Once sent nothing is next: a step left undone (income proof, say) was skipped, and shows as "Not added".
    else if (sent) state = "optional";
    else if (reachedNow) state = "locked";
    else if (optional[s.id]) state = "optional";
    else {
      state = "now";
      reachedNow = true;
    }
    return { id: s.id, href: s.href, number: i + 1, state };
  });
  const missingDocument = documents?.checklist.find((item) => item.required && (item.status === "missing" || item.status === "rejected")) ?? null;
  return { application, steps, missingDocument, next: steps.find((s) => s.state === "now") ?? null, sent };
}

// The newest journey any screen loaded, so the side menu on a laptop shows the steps at once and follows every change.
let latest: Journey | null = null;
let started = 0;
let applied = 0;
const listeners = new Set<() => void>();

/** Loads what the steps depend on, and shares the answer with the side menu (an older answer never replaces a newer one). */
export async function loadJourney(): Promise<Journey> {
  const mine = ++started;
  const found = await fetchJourney();
  if (mine > applied) {
    applied = mine;
    latest = found;
    listeners.forEach((listener) => listener());
  }
  return found;
}

/** Forgets the shared steps, on sign out, so the next person in this browser tab never sees them. */
export function forgetJourney() {
  applied = started;
  latest = null;
  listeners.forEach((listener) => listener());
}

/** The steps for the side menu: the last ones known at once, then fresh ones when `load` is true. */
export function useSharedJourney(load: boolean): Journey | null {
  const journey = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => latest,
    () => null,
  );
  useEffect(() => {
    if (load) loadJourney().catch(() => undefined);
  }, [load]);
  return journey;
}

async function fetchJourney(): Promise<Journey> {
  const { current } = await api<{ current: ApplicationView | null }>("/applications/current");
  if (!current || current.application.stage !== "chosen") return journeyFrom({ application: current, documents: null, file: null });
  const id = current.application.id;
  const [documents, file] = await Promise.all([api<DocumentsView>(`/applications/${id}/documents`), api<FileView>(`/applications/${id}/file`)]);
  return journeyFrom({ application: current, documents, file });
}

/** May this page be open now? Pages of a step can be opened when the step is not locked. */
export function canOpen(journey: Journey, step: StepId, { afterSending = false } = {}) {
  if (journey.sent) return afterSending;
  return journey.steps.find((s) => s.id === step)!.state !== "locked";
}

/**
 * For a step's page: loads the journey and sends the applicant on when the page can't be used now:
 * to sign-in or the notice, to the step they are on when this one is locked, or home once the file is sent.
 * `afterSending`: the page can still be looked at once sent (read-only).
 */
export function useStep(step: StepId, { afterSending = false } = {}) {
  const router = useRouter();
  const [journey, setJourney] = useState<Journey | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);

  const reload = useCallback(async () => {
    const found = await loadJourney();
    if (!canOpen(found, step, { afterSending })) {
      router.replace(found.sent ? "/home" : (found.next?.href ?? "/home"));
      return null;
    }
    setJourney(found);
    return found;
  }, [router, step, afterSending]);

  useEffect(() => {
    getMe()
      .then(async (me) => {
        if (!me) return router.replace("/");
        if (nextScreen(me) !== "/home") return router.replace(nextScreen(me));
        await reload();
      })
      .catch((e) => setError(errorKey(e)));
  }, [router, reload]);

  return { journey, error, reload };
}
