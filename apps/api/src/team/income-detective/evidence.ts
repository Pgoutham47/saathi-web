import { createHash } from 'node:crypto';
import type { Language } from '../../db/schema.js';
import type { IncomeSummary } from '../../income/analysis/summary.js';
import type { IncomeDocumentRow } from '../../income/income.repository.js';
import type { Channel, NonIncomeReason } from '../../income/types.js';
import type { Cited, TeamQuestion } from '../types.js';

/** One transaction as the detective sees it: masked party, rupees, and an id it can cite (t1, t2…). */
export interface EvidenceTxn {
  id: string;
  /** Which statement: "Canara Bank ••1234" or "PhonePe". */
  account: string;
  date: string;
  direction: 'in' | 'out';
  /** Rupees. */
  amount: number;
  channel: Channel;
  /** The other party masked ("R… K…"), never a name or UPI id. */
  party: string | null;
  /** Set when Saathi's rules already left it out of income (own transfer, loan, refund…). */
  notIncome: NonIncomeReason | null;
}

export interface EvidencePhoto {
  id: string;
  documentId: string;
  kind: string;
  mimeType: string;
}

/** Everything the income detective may look at, built from what Saathi already read. Nothing here goes back into the rules. */
export interface EvidencePack {
  language: Language;
  /** The rule-based summary: the numbers the detective must not change. Rupees. */
  summary: {
    status: IncomeSummary['status'];
    trust: IncomeSummary['trust'];
    monthlyIncome: number | null;
    weakestMonth: IncomeSummary['weakestMonth'];
    months: IncomeSummary['months'];
    payers: number;
    leftOut: IncomeSummary['removed'];
    reasons: { id: string; tone: string; text: string }[];
  };
  statements: { account: string; source: 'bank' | 'upi_app'; from: string | null; to: string | null; transactions: number }[];
  txns: EvidenceTxn[];
  photos: EvidencePhoto[];
  answers: { id: string; question: string; answer: string }[];
}

const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`));
const rupees = (paise: number) => Math.round(paise / 100);

/** Photo types Claude can look at. HEIC and PDF photos are listed but not shown. */
export const VIEWABLE = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export function buildEvidence(docs: IncomeDocumentRow[], summary: IncomeSummary, questions: TeamQuestion[], language: Language): EvidencePack {
  const statements: EvidencePack['statements'] = [];
  const all: Omit<EvidenceTxn, 'id'>[] = [];
  const seen = new Set<string>();
  for (const d of docs) {
    if (d.status !== 'read' || !d.parsed) continue;
    const p = d.parsed;
    const account = p.source === 'upi_app' ? p.institution : `${p.institution}${p.accountLast4 ? ` ••${p.accountLast4}` : ''}`;
    let count = 0;
    for (const t of p.txns) {
      // The same row in two overlapping statements is one transaction (as in the income summary).
      const key = `${account}|${t.date}|${t.direction}|${t.amount}|${t.balance ?? t.ref}`;
      if (seen.has(key)) continue;
      seen.add(key);
      count++;
      all.push({ account, date: t.date, direction: t.direction, amount: rupees(t.amount), channel: t.channel, party: t.partyLabel, notIncome: t.nonIncome });
    }
    statements.push({ account, source: p.source, from: p.from, to: p.to, transactions: count });
  }
  all.sort((a, b) => a.date.localeCompare(b.date) || a.account.localeCompare(b.account) || b.amount - a.amount);
  const photos = docs
    .filter((d) => d.kind === 'photo')
    .map((d, i) => ({ id: `p${i + 1}`, documentId: d.id, kind: d.photoKind ?? 'other', mimeType: d.mimeType }));

  return {
    language,
    summary: {
      status: summary.status,
      trust: summary.trust,
      monthlyIncome: summary.monthlyIncome,
      weakestMonth: summary.weakestMonth,
      months: summary.months,
      payers: summary.payers,
      leftOut: summary.removed,
      reasons: summary.reasons.map((r) => ({ id: r.id, tone: r.tone, text: fill(r.text.en, r.values) })),
    },
    statements,
    txns: all.map((t, i) => ({ id: `t${i + 1}`, ...t })),
    photos,
    answers: questions.filter((q) => q.answer !== null).map((q) => ({ id: q.id, question: q.question.en, answer: q.answer! })),
  };
}

export interface TxnFilter {
  month?: string;
  direction?: 'in' | 'out';
  minAmount?: number;
  party?: string;
  /** Only the ones the rules left out of income, or only the ones they counted. */
  counted?: boolean;
  ids?: string[];
}

/** At most this many transactions per look, so one call can't flood the conversation. */
export const MAX_TXNS = 80;

export function findTxns(pack: EvidencePack, f: TxnFilter): { txns: EvidenceTxn[]; total: number } {
  const ids = f.ids?.length ? new Set(f.ids) : null;
  const found = pack.txns.filter(
    (t) =>
      (!ids || ids.has(t.id)) &&
      (!f.month || t.date.startsWith(f.month)) &&
      (!f.direction || t.direction === f.direction) &&
      (f.minAmount === undefined || t.amount >= f.minAmount) &&
      (!f.party || t.party === f.party) &&
      (f.counted === undefined || (t.notIncome === null) === f.counted),
  );
  return { txns: found.slice(0, MAX_TXNS), total: found.length };
}

/** The ids a report may cite: transactions, photos, answers, and the summary itself. */
export function knownIds(pack: EvidencePack): Set<string> {
  return new Set(['summary', ...pack.txns.map((t) => t.id), ...pack.photos.map((p) => p.id), ...pack.answers.map((a) => a.id)]);
}

/**
 * What the detective works from: the documents (by id and content hash) and the answers to its questions. A new
 * statement, a removed photo or a new answer changes it, and the detective runs again; nothing else does.
 */
export function inputDigest(docs: Pick<IncomeDocumentRow, 'id' | 'sha256'>[], questions: TeamQuestion[]): string {
  const parts = [...docs.map((d) => `${d.id}:${d.sha256}`).sort(), ...questions.filter((q) => q.answer !== null).map((q) => `${q.id}=${q.answer}`)];
  return createHash('sha256').update(parts.join('\n')).digest('hex');
}

/** What each id cited in a report is, for the screen (the evidence pack itself is not kept). */
export function describeCited(pack: EvidencePack, ids: string[], questions: TeamQuestion[]): Record<string, Cited> {
  const out: Record<string, Cited> = {};
  for (const id of new Set(ids)) {
    if (id === 'summary') out[id] = { kind: 'summary' };
    const t = pack.txns.find((x) => x.id === id);
    if (t) out[id] = { kind: 'txn', date: t.date, amount: t.amount, direction: t.direction, party: t.party, account: t.account, counted: t.notIncome === null };
    const p = pack.photos.find((x) => x.id === id);
    if (p) out[id] = { kind: 'photo', photoKind: p.kind, documentId: p.documentId };
    const q = questions.find((x) => x.id === id && x.answer !== null);
    if (q) out[id] = { kind: 'answer', question: q.question, answer: q.answer! };
  }
  return out;
}
