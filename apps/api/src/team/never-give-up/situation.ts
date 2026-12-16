import { createHash } from 'node:crypto';
import type { FileIncome } from '../../application-file/income.js';
import type { FileIncomeStory } from '../../application-file/income-story.js';
import type { Language, LendingFileStatus, RejectionReasonCode } from '../../db/schema.js';
import { KIND_LABELS } from '../../documents/kinds.js';
import type { RequestSummary, TimelineStep } from '../../lending/file-status.service.js';
import type { Text } from '../../profile/facts.js';
import type { OtherAgentReport, Said, TeamQuestion } from '../types.js';

/** sent_back: the bank or office asked for more · rejected: it said no. Nothing else needs this agent. */
export type Case = 'sent_back' | 'rejected';

export function caseOf(status: LendingFileStatus | undefined | null): Case | null {
  if (status === 'waiting_on_applicant') return 'sent_back';
  if (status === 'rejected') return 'rejected';
  return null;
}

/**
 * Where in Saathi (or outside it) the owner does the thing. A fixed list, so the screen shows a real place, never one
 * the AI made up. reply: the reply box on the status screen · next_option: the "what next" page after a no ·
 * helper: their helper or SHG leader · office: the bank branch or office itself · none: nothing to go to.
 */
export const PLACES = ['reply', 'next_option', 'helper', 'office', 'none'] as const;
export type Place = (typeof PLACES)[number];

/** What each rejection code means, in plain English, for the AI to explain (not to repeat word for word). */
export const REASON_MEANING: Record<RejectionReasonCode, string> = {
  income_too_low: 'The income the bank could see was too low for the loan amount asked.',
  existing_loans: 'The owner already has loans running, so a new instalment looked too heavy.',
  credit_history: 'Something in the past loan record (a late or unpaid loan) worried the bank.',
  documents: 'A document could not be accepted (unclear, wrong, missing or not matching).',
  not_eligible: 'The owner does not fit this scheme’s rules.',
  no_funds: 'The scheme has no money or places left for now. This is not about the owner.',
  other: 'Another reason; the officer’s note (if any) says more.',
};

/** Facts from the sent file the agent may see: the business and the loan, never names, phone numbers or ids. */
const FACTS_SHOWN = ['activity', 'business_age_years', 'loan_amount', 'loan_purpose', 'area', 'gender'] as const;

/** Everything the never give up agent sees: built from the sent file, its steps and the rules engine. Read only. */
export interface Situation {
  language: Language;
  case: Case;
  /** Who has the file, without naming the branch or bank. */
  sentTo: 'bank branch' | 'government scheme office';
  applied: { path: 'scheme' | 'bank_loan'; scheme: string | null; facts: Record<string, unknown>; otherLoans: string[] };
  /** Open requests, with short ids (r1, r2…) the advice cites. */
  requests: { id: string; round: number; kind: 'document' | 'question'; document: string | null; note: string | null }[];
  /** Requests asked and already answered, for context. */
  earlier: { round: number; kind: 'document' | 'question'; document: string | null }[];
  rejection: { reason: RejectionReasonCode; meaning: string; note: string | null } | null;
  /** The rules engine's next option after a rejection, or null when it has none. The AI may not name any other. */
  nextOption: { path: 'scheme' | 'bank_loan'; scheme: string | null; status: 'eligible' | 'maybe' | null; benefit: string | null } | null;
  steps: { type: string; date: string }[];
  /** The income figures that were sent (fixed rules), and the income detective's story, if it was in the file. */
  income: FileIncome | null;
  incomeStory: { summary: string; concerns: string[] } | null;
  answers: { id: string; question: string; answer: string }[];
}

export interface NextOption {
  path: 'scheme' | 'bank_loan';
  schemeId: string | null;
  status: 'eligible' | 'maybe' | null;
  name: Text | null;
  benefit: Text | null;
}

/** The sent file, as stored in the approval's snapshot (what the owner approved and sent). */
export interface SentSnapshot {
  data?: {
    facts?: Record<string, unknown>;
    loans?: { lenderType?: string }[];
    income?: FileIncome | null;
    incomeStory?: FileIncomeStory;
  };
}

export interface SituationInput {
  language: Language;
  file: { status: LendingFileStatus; desk: 'lender' | 'agency'; path: 'scheme' | 'bank_loan'; rejection: { reason: string | null; note: string | null } | null };
  schemeName: string | null;
  requests: RequestSummary[];
  timeline: Pick<TimelineStep, 'type' | 'at'>[];
  snapshot: SentSnapshot | null;
  nextOption: NextOption | null;
  questions: TeamQuestion[];
}

/** The short ids the advice uses for open requests (r1, r2…), in the order they were asked. */
export function requestIds(requests: RequestSummary[]): Map<string, string> {
  return new Map(requests.filter((r) => r.status === 'open').map((r, i) => [`r${i + 1}`, r.id]));
}

const isReason = (r: string | null | undefined): r is RejectionReasonCode => !!r && r in REASON_MEANING;

export function buildSituation(input: SituationInput): Situation {
  const kase = caseOf(input.file.status);
  if (!kase) throw new Error('No case for this file');
  const data = input.snapshot?.data ?? {};
  const facts = Object.fromEntries(FACTS_SHOWN.filter((k) => data.facts?.[k] !== undefined).map((k) => [k, data.facts![k]]));
  const label = (r: RequestSummary) => (r.documentKind ? KIND_LABELS[r.documentKind as keyof typeof KIND_LABELS]?.en ?? r.documentKind : null);
  // After a "no" the officer's open requests no longer matter: they are not shown as things to do.
  const open = kase === 'sent_back' ? [...requestIds(input.requests)].map(([, uuid]) => input.requests.find((r) => r.id === uuid)!) : [];
  const reason = isReason(input.file.rejection?.reason) ? input.file.rejection.reason : 'other';
  const story = data.incomeStory;
  return {
    language: input.language,
    case: kase,
    sentTo: input.file.desk === 'lender' ? 'bank branch' : 'government scheme office',
    applied: { path: input.file.path, scheme: input.schemeName, facts, otherLoans: (data.loans ?? []).map((l) => l.lenderType ?? 'other') },
    requests: open.map((r, i) => ({ id: `r${i + 1}`, round: r.round, kind: r.kind, document: label(r), note: r.note })),
    earlier: input.requests.filter((r) => r.status !== 'open').map((r) => ({ round: r.round, kind: r.kind, document: label(r) })),
    rejection: kase === 'rejected' ? { reason, meaning: REASON_MEANING[reason], note: input.file.rejection?.note ?? null } : null,
    nextOption:
      kase === 'rejected' && input.nextOption
        ? { path: input.nextOption.path, scheme: input.nextOption.name?.en ?? null, status: input.nextOption.status, benefit: input.nextOption.benefit?.en ?? null }
        : null,
    steps: input.timeline.filter((s) => s.type !== 'file.opened').map((s) => ({ type: s.type, date: s.at.toISOString().slice(0, 10) })),
    income: data.income ?? null,
    incomeStory: story ? { summary: story.summary.en, concerns: story.concerns.map((c) => c.text.en) } : null,
    answers: input.questions.filter((q) => q.answer !== null).map((q) => ({ id: q.id, question: q.question.en, answer: q.answer! })),
  };
}

/**
 * What a run works from: the case, every request ever asked (not whether it is answered: answering one of two needs no
 * new advice), the rejection, the owner's language and their answers. A change means the situation changed: run again.
 */
export function situationDigest(input: {
  status: LendingFileStatus;
  requests: Pick<RequestSummary, 'id'>[];
  rejection: { reason: string | null; note: string | null } | null;
  language: Language;
  questions: TeamQuestion[];
}): string {
  const parts = [
    `case=${caseOf(input.status)}`,
    `lang=${input.language}`,
    ...input.requests.map((r) => `req=${r.id}`).sort(),
    `rejection=${input.rejection ? `${input.rejection.reason}|${input.rejection.note ?? ''}` : ''}`,
    ...input.questions.filter((q) => q.answer !== null).map((q) => `${q.id}=${q.answer}`),
  ];
  return createHash('sha256').update(parts.join('\n')).digest('hex');
}

/** What the never give up agent stores in team_reports.report. */
export interface NeverGiveUpReport extends OtherAgentReport {
  agent: 'never_give_up';
  language: Language;
  case: Case;
  /** One short sentence to keep going. */
  headline: Said;
  /** Sent back: what each open request means, what to bring or write, and where. requestId is the request's own id. */
  requests: { requestId: string; meaning: Said; bring: Said; where: Place }[];
  /** Rejected: the reason in plain words, without blame. */
  reason: Said | null;
  /** Rejected: what can be fixed. */
  fixes: { text: Said; where: Place }[];
  /** Rejected: the rules engine's next option (never the AI's), with the AI's words about it. */
  nextOption: (NextOption & { words: Said | null }) | null;
  /** Rejected with no next option from the rules: the AI's words on what to do instead. */
  nextStep: Said | null;
}
