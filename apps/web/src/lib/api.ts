export type Language = "en" | "kn" | "hi";
export type Role = "applicant" | "helper" | "lender" | "agency" | "federation" | "admin";

export interface User {
  id: string;
  role: Role;
  phone: string | null;
  email: string | null;
  name: string | null;
  language: Language;
  /** Set while a helper or a group leader works for this applicant (Phase 6). */
  actingBy?: { as: "helper" | "group_leader"; name: string | null };
}

export interface Me {
  user: User;
  consent: { required: string; given: boolean; givenAt: string | null };
}

export interface Notice {
  version: string;
  language: Language;
  title: string;
  intro: string;
  items: { data: string; why: string }[];
  whoSees: string;
  kept: string;
  rights: string[];
  complain: string;
  agree: string;
  /** The separate, optional yes to AI (data goes to the USA), shown unticked. */
  aiChoice: string;
  aiChoiceHint: string;
  grievanceContact: string | null;
}

/** The person's own yes to AI, and what this server would use it for. */
export interface AiChoice {
  allowed: boolean;
  features: { chat: boolean; reading: boolean; team: boolean };
}

export interface HistoryEvent {
  id: number;
  at: string;
  action: string;
}

/** A failed API call. status 0 means the network failed. */
export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

/** Calls the API through this app's /api rewrite. */
export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await request(path, init);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** Calls a route that answers as it goes (one JSON object per line): onText gets the reply so far; resolves with the view. */
export async function apiStream<T = unknown>(path: string, body: unknown, onText: (soFar: string) => void): Promise<T> {
  const res = await request(path, { method: "POST", body });
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read().catch(() => {
      throw new ApiError(0, "network");
    });
    buffer += value ?? "";
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const line of lines) {
      const message = JSON.parse(line) as { text?: string; view?: T; error?: boolean };
      if (message.error) throw new ApiError(500, "stream");
      if (message.view) return message.view;
      if (message.text !== undefined) onText(message.text);
    }
    // Cut off before the view arrived.
    if (done) throw new ApiError(0, "network");
  }
}

async function request(path: string, init: { method?: string; body?: unknown }): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: init.method ?? "GET",
      headers: init.body === undefined ? undefined : { "content-type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "network");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const issues: string[] = Array.isArray(body?.issues) ? body.issues : [];
    throw new ApiError(res.status, [body?.message ?? res.statusText, ...issues].join("\n"));
  }
  return res;
}

/** The signed-in person, or null. */
export async function getMe(): Promise<Me | null> {
  try {
    return await api<Me>("/me");
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Phase 1: the application, its interview and results.

export interface Text {
  en: string;
  kn: string;
  hi: string;
}

export interface QuestionView {
  key: string;
  kind: "enum" | "boolean" | "number" | "text" | "loans";
  question: Text;
  hint?: Text;
  options?: { value: string; label: Text }[];
  min?: number;
  max?: number;
  unit?: "rupees" | "years";
  /** A question only a scheme needs: the applicant may say "not sure". */
  canSkip: boolean;
}

export type LenderType = "moneylender" | "shg" | "bank" | "mfi" | "family_friends" | "other";

export interface ExistingLoan {
  id: string;
  lenderType: LenderType;
  amount: number;
  rateBasisPoints: number;
  ratePeriod: "month" | "year";
}

export interface ApplicationChoice {
  path: "scheme" | "bank_loan";
  schemeId?: string;
  status?: "eligible" | "maybe";
}

export interface ApplicationView {
  application: {
    id: string;
    stage: "interview" | "results" | "chosen";
    choice: ApplicationChoice | null;
    choiceName: Text | null;
    createdAt: string;
  };
  agentMode: "claude" | "scripted";
  messages: { id: number; role: "agent" | "applicant"; text: string; at: string }[];
  question: QuestionView | null;
  /** `left` is an estimate: the questions follow the business, so later answers can add or remove some. */
  progress: { answered: number; left: number };
  loans: ExistingLoan[];
}

export type SchemeStatus = "eligible" | "maybe" | "not_eligible";

export interface SchemeResult {
  schemeId: string;
  versionId: string;
  name: Text;
  runBy: Text;
  level: "central" | "karnataka";
  benefitType: "subsidy" | "interest" | "loan";
  benefit: Text;
  maxLoan?: number;
  amountFits: boolean;
  status: SchemeStatus;
  window: { state: "open" | "closed" | "paused" | "check"; opens?: string; note?: Text };
  conditions: {
    id: string;
    result: "met" | "not_met" | "unknown";
    label: Text;
    failReason: Text;
    source: { url: string; quote: string; page?: string };
  }[];
  questions: QuestionView[];
  documents: Text[];
  howToApply: Text;
  applyUrl?: string;
  sources: { title: string; url: string; date?: string }[];
  lastChecked: string;
}

export interface ResultsView {
  deadline?: string;
  application: { id: string; stage: "interview" | "results" | "chosen"; choice: ApplicationChoice | null };
  schemes: SchemeResult[];
  loans: (ExistingLoan & {
    yearlyRatePercent: number;
    yearlyCost: number;
    bankExamplePercent: number;
    bankExampleCost: number;
    saving: number;
  })[];
}

/** Rupees the Indian way: ₹1,50,000. */
export const rupees = (n: number) => n.toLocaleString("en-IN");

// Admin: scheme rules and their two-person check.

export type SchemeVersionStatus = "draft" | "in_review" | "live" | "retired" | "rejected";

export interface SchemeVersionRow {
  id: string;
  schemeId: string;
  version: number;
  status: SchemeVersionStatus;
  name: string;
  createdBy: string;
  createdAt: string;
  submittedAt: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
}

export interface SchemeCheck {
  fact: string;
  op: string;
  value: string | number | boolean | (string | number | boolean)[];
}

export interface SchemeData {
  id: string;
  name: Text;
  conditions: {
    id: string;
    label: Text;
    failReason: Text;
    source: { url: string; quote: string; page?: string };
    all?: SchemeCheck[];
    any?: SchemeCheck[];
    when?: SchemeCheck[];
  }[];
  window: { kind: string; opens?: string; closes?: string; note?: Text };
  sources: { title: string; url: string; date?: string }[];
  tests: { name: string; expect: string }[];
  lastChecked: string;
  [key: string]: unknown;
}

export interface SchemeVersionDetail extends Omit<SchemeVersionRow, "name"> {
  data: SchemeData;
  reviewNote: string | null;
  testFailures: string[];
}
