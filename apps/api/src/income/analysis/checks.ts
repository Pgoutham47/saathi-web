import { daysBetween, monthOf, namesMatch, normalizeName } from '../parse/values.js';
import type { ParsedStatement, SignatureInfo, Txn } from '../types.js';

/**
 * Checks on one statement: does it check out? Each check is pass / warn / fail / unknown with the numbers behind it,
 * so the screen and the lender can say exactly what was checked.
 */

export type CheckResult = 'pass' | 'warn' | 'fail' | 'unknown';
export type CheckId = 'signature' | 'edited_with' | 'balances' | 'name' | 'account' | 'recent' | 'long_enough' | 'upi_match';

export interface Check {
  id: CheckId;
  result: CheckResult;
  values?: Record<string, string | number>;
}

/** Fixed thresholds, published with the summary. */
export const RULES = {
  /** Statement must end within this many days of upload. */
  recentDays: 45,
  /** Too old after this many days. */
  staleDays: 90,
  /** Months of history wanted; below `minMonths` the history is thin. */
  wantMonths: 6,
  minMonths: 3,
};

export interface StatementDoc {
  parsed: ParsedStatement;
  signature: SignatureInfo | null;
  passbookLast4: string | null;
  uploadedAt: Date;
}

export function statementChecks(doc: StatementDoc, applicantName: string | null): Check[] {
  const s = doc.parsed;
  const checks: Check[] = [];
  if (s.source === 'bank') {
    checks.push(signatureCheck(doc.signature, s.institution));
    if (doc.signature?.editedWith) checks.push({ id: 'edited_with', result: 'warn', values: { tool: doc.signature.editedWith } });
    checks.push(balanceCheck(s));
  }
  const name = nameCheck(s.holderName, applicantName);
  // A UPI app statement carries the shop's name, which often isn't the owner's: only a match counts.
  checks.push(s.source === 'upi_app' && name.result === 'fail' ? { id: 'name', result: 'unknown', values: { missing: 'business_name' } } : name);
  checks.push(accountCheck(s.accountLast4, doc.passbookLast4));
  checks.push(recentCheck(s, doc.uploadedAt));
  checks.push(lengthCheck(s));
  return checks;
}

export function signatureCheck(sig: SignatureInfo | null, institution: string): Check {
  if (!sig || sig.state === 'none' || sig.state === 'not_pdf') return { id: 'signature', result: 'unknown', values: { state: sig?.state ?? 'not_pdf' } };
  if (sig.state === 'invalid') return { id: 'signature', result: 'fail', values: { problem: sig.problem ?? 'unreadable' } };
  const byBank = signerIsBank(sig, institution);
  const trusted = sig.chain === 'trusted' && byBank;
  return { id: 'signature', result: trusted ? 'pass' : 'warn', values: { signer: sig.signer ?? '', chain: sig.chain ?? 'unchecked', byBank: byBank ? 1 : 0 } };
}

/** The certificate is in the bank's name (e.g. "STATE BANK OF INDIA"). */
export function signerIsBank(sig: SignatureInfo, institution: string) {
  return normalizeName(sig.signer ?? '').includes(normalizeName(institution));
}

/** Row by row: balance before + money in − money out = balance after. Edited statements usually break this. */
export function balanceCheck(s: ParsedStatement): Check {
  let prev = s.openingBalance;
  let rows = 0;
  let breaks = 0;
  let first: string | null = null;
  for (const t of s.txns) {
    if (t.balance === null) continue;
    if (prev !== null) {
      rows++;
      const expected = prev + (t.direction === 'in' ? t.amount : -t.amount);
      if (expected !== t.balance) {
        breaks++;
        first ??= t.date;
      }
    }
    prev = t.balance;
  }
  if (s.closingBalance !== null && prev !== null && prev !== s.closingBalance) {
    breaks++;
    first ??= s.to ?? '';
  }
  if (!rows) return { id: 'balances', result: 'unknown' };
  return breaks ? { id: 'balances', result: 'fail', values: { rows: breaks, date: first ?? '' } } : { id: 'balances', result: 'pass', values: { rows } };
}

export function nameCheck(holder: string | null, applicant: string | null): Check {
  if (!holder || !applicant) return { id: 'name', result: 'unknown', values: { missing: !holder ? 'statement' : 'applicant' } };
  return { id: 'name', result: namesMatch(holder, applicant) ? 'pass' : 'fail' };
}

export function accountCheck(statementLast4: string | null, passbookLast4: string | null): Check {
  if (!statementLast4 || !passbookLast4) return { id: 'account', result: 'unknown', values: { last4: statementLast4 ?? '' } };
  return { id: 'account', result: statementLast4 === passbookLast4 ? 'pass' : 'fail', values: { last4: statementLast4 } };
}

export function recentCheck(s: ParsedStatement, uploadedAt: Date): Check {
  const end = s.to ?? s.txns.at(-1)?.date;
  if (!end) return { id: 'recent', result: 'unknown' };
  const days = daysBetween(end, uploadedAt.toISOString().slice(0, 10));
  return { id: 'recent', result: days <= RULES.recentDays ? 'pass' : days <= RULES.staleDays ? 'warn' : 'fail', values: { date: end, days } };
}

export function lengthCheck(s: ParsedStatement): Check {
  const from = s.from ?? s.txns[0]?.date;
  const to = s.to ?? s.txns.at(-1)?.date;
  if (!from || !to) return { id: 'long_enough', result: 'unknown' };
  const months = monthsCovered(from, to);
  return { id: 'long_enough', result: months >= RULES.wantMonths ? 'pass' : months >= RULES.minMonths ? 'warn' : 'fail', values: { months, from, to } };
}

/** Whole months from one date to another ("2026-06-01" to "2026-11-30" is 6). */
export function monthsCovered(from: string, to: string) {
  return Math.round((daysBetween(from, to) + 1) / 30.44);
}

/** The calendar months fully inside a period. */
export function fullMonths(from: string, to: string): string[] {
  const months: string[] = [];
  const d = new Date(`${monthOf(from)}-01T00:00:00Z`);
  if (from.slice(8) !== '01') d.setUTCMonth(d.getUTCMonth() + 1);
  for (;;) {
    const start = d.toISOString().slice(0, 10);
    const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
    if (end > to) break;
    months.push(start.slice(0, 7));
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
  return months;
}

/**
 * UPI app payments must show up as money arriving in the bank: matched by UPI reference when both have it,
 * otherwise by the same amount within a day. Only the days both statements cover are compared.
 */
export function upiCrossCheck(upi: ParsedStatement, bankTxns: Txn[], bankFrom: string, bankTo: string): Check {
  const payments = upi.txns.filter((t) => t.direction === 'in' && t.date >= bankFrom && t.date <= bankTo);
  if (!payments.length) return { id: 'upi_match', result: 'unknown' };
  const credits = bankTxns.filter((t) => t.direction === 'in');
  const used = new Set<Txn>();
  const byRef = new Map(credits.filter((c) => c.ref).map((c) => [c.ref!, c]));
  let matched = 0;
  for (const p of payments) {
    let hit = p.ref ? byRef.get(p.ref) : undefined;
    if (hit && used.has(hit)) hit = undefined;
    hit ??= credits.find((c) => !used.has(c) && c.amount === p.amount && Math.abs(daysBetween(p.date, c.date)) <= 1);
    if (hit) {
      used.add(hit);
      matched++;
    }
  }
  const percent = Math.round((matched / payments.length) * 100);
  return { id: 'upi_match', result: percent >= 90 ? 'pass' : percent >= 70 ? 'warn' : 'fail', values: { percent, payments: payments.length, matched } };
}
