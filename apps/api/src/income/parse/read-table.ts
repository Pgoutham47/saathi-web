import type { ParsedStatement, Txn } from '../types.js';
import { FORMATS, NOT_YET, normalizeHeading, type Column, type Format } from './formats.js';
import { readNarration } from './narration.js';
import { maskParty, parseAmount, parseDate, partyKey } from './values.js';

export type ReadResult =
  | { ok: true; statement: ParsedStatement; skippedRows: number }
  | { ok: false; reason: 'unsupported' | 'unreadable'; institution?: string };

interface Header {
  index: number;
  format: Format;
  columns: Partial<Record<Column, number>>;
}

/** Finds the column headings row and which format it belongs to. */
export function findHeader(rows: string[][], fullText: string): Header | { index: -1; matchedHeadings: boolean } {
  let matchedHeadings = false;
  for (let index = 0; index < Math.min(rows.length, 80); index++) {
    const cells = rows[index].map(normalizeHeading);
    const candidates: Header[] = [];
    for (const format of FORMATS) {
      const columns: Partial<Record<Column, number>> = {};
      for (const [column, names] of Object.entries(format.columns) as [Column, string[]][]) {
        const used = new Set(Object.values(columns));
        const at = cells.findIndex((c, i) => !used.has(i) && names.includes(c));
        if (at >= 0) columns[column] = at;
      }
      if (format.required.every((c) => columns[c] !== undefined)) candidates.push({ index, format, columns });
    }
    if (!candidates.length) continue;
    matchedHeadings = true;
    // Several banks use the same headings: the bank's name or IFSC code decides, looked for above the table first
    // (the descriptions below mention other banks' codes).
    const above = rows.slice(0, index).map((r) => r.join(' ')).join('\n');
    const marked = candidates.find((c) => c.format.marks.test(above)) ?? candidates.find((c) => c.format.marks.test(fullText));
    if (marked) return marked;
  }
  return { index: -1, matchedHeadings };
}

/** Which known bank the text mentions, when we can't read it. */
export function recognise(fullText: string): string | undefined {
  return NOT_YET.find((b) => b.marks.test(fullText))?.institution ?? FORMATS.find((f) => f.marks.test(fullText))?.institution;
}

const SUCCESS = /success|complete|credited|settled|paid|received/i;

/**
 * Reads a statement already split into rows of cells (from a CSV, or from a PDF's lines lined up under the headings).
 * `kind` is "csv" or "pdf", recorded in the format id.
 */
/** Limits that keep one upload from tying up the server: no real statement row or cell comes close. */
export const MAX_ROWS = 20_000;
export const MAX_CELL = 500;

export function readTable(input: string[][], kind: 'csv' | 'pdf'): ReadResult {
  if (input.length > MAX_ROWS) return { ok: false, reason: 'unreadable' };
  const rows = input.map((r) => r.map((c) => (c.length > MAX_CELL ? c.slice(0, MAX_CELL) : c)));
  const fullText = rows.map((r) => r.join(' ')).join('\n');
  const header = findHeader(rows, fullText);
  if (header.index < 0) {
    const institution = recognise(fullText);
    return { ok: false, reason: institution || ('matchedHeadings' in header && header.matchedHeadings) ? 'unsupported' : 'unreadable', institution };
  }
  const { format, columns } = header as Header;
  const preamble = rows
    .slice(0, header.index)
    .map((r) => r.map((c) => c.trim()).filter(Boolean).join(' '))
    .join('\n');
  const meta = readMeta(format, preamble);
  const headingRow = rows[header.index].map(normalizeHeading).join('|');
  const cell = (row: string[], column: Column) => (columns[column] === undefined ? '' : (row[columns[column]!] ?? '').trim());

  interface Pending {
    date: string;
    direction: 'in' | 'out';
    amount: number;
    balance: number | null;
    narration: string;
    party: string;
    ref: string;
  }
  const pending: Pending[] = [];
  let skippedRows = 0;

  for (const row of rows.slice(header.index + 1)) {
    if (!row.some((c) => c.trim())) continue;
    if (row.map(normalizeHeading).join('|') === headingRow) continue; // the headings again, on a new page
    const date = parseDate(cell(row, 'date'));
    if (!date) {
      // A description that runs onto a second line.
      const rest = row.filter((_, i) => i !== columns.narration).some((c) => c.trim());
      const text = cell(row, 'narration');
      if (text && !rest && pending.length && format.source === 'bank') pending.at(-1)!.narration += text;
      else if (row.some((c) => parseAmount(c)) && !/opening|closing|total|balance/i.test(row.join(' '))) skippedRows++;
      continue;
    }
    if (columns.status !== undefined && !SUCCESS.test(cell(row, 'status'))) continue;

    let direction: 'in' | 'out';
    let amount: number;
    const debit = parseAmount(cell(row, 'debit'));
    const credit = parseAmount(cell(row, 'credit'));
    const single = parseAmount(cell(row, 'amount'));
    if (debit?.paise || credit?.paise) {
      direction = credit?.paise ? 'in' : 'out';
      amount = Math.abs((credit?.paise ? credit : debit)!.paise);
    } else if (single) {
      // A business UPI statement lists only payments received; the app's own statement says which way each one went.
      const side = columns.side !== undefined ? sideOf(cell(row, 'side')) || single.side : format.source === 'upi_app' ? 'cr' : single.side;
      if (side !== 'cr' && side !== 'dr') {
        skippedRows++;
        continue;
      }
      direction = side === 'cr' ? 'in' : 'out';
      amount = Math.abs(single.paise);
    } else {
      skippedRows++;
      continue;
    }
    const bal = parseAmount(cell(row, 'balance'));
    const balance = bal ? (bal.side === 'dr' ? -Math.abs(bal.paise) : bal.paise) : null;
    pending.push({
      date,
      direction,
      amount,
      balance,
      narration: cell(row, 'narration'),
      party: cell(row, 'party') || cell(row, 'vpa'),
      ref: cell(row, 'ref'),
    });
  }
  if (!pending.length) return { ok: false, reason: 'unreadable', institution: format.institution };

  // Newest first in the file: turn it round so balances run forward.
  if (pending.length > 1 && pending[0].date > pending.at(-1)!.date) pending.reverse();

  const txns: Txn[] = pending.map((p) => {
    if (format.source === 'upi_app') {
      const party = p.party || detailsParty(p.narration);
      const ref = /\d{12}/.exec(p.ref)?.[0] ?? (p.ref || /UTR\s*(?:No\.?)?\s*:?\s*(\d{12})\b/i.exec(p.narration)?.[1] || null);
      return { date: p.date, direction: p.direction, amount: p.amount, balance: null, channel: 'upi', partyKey: party && partyKey(party), partyLabel: party && maskParty(party), ref, nonIncome: null };
    }
    const n = readNarration(p.narration, p.direction, meta.holderName);
    return {
      date: p.date,
      direction: p.direction,
      amount: p.amount,
      balance: p.balance,
      channel: n.channel,
      partyKey: n.party && partyKey(n.party),
      partyLabel: n.party && maskParty(n.party),
      ref: n.ref,
      nonIncome: n.nonIncome,
    };
  });

  const first = txns[0];
  const opening = meta.opening ?? (first.balance !== null ? first.balance - (first.direction === 'in' ? first.amount : -first.amount) : null);
  return {
    ok: true,
    skippedRows,
    statement: {
      source: format.source,
      format: `${format.id}-${kind}`,
      institution: format.institution,
      holderName: meta.holderName,
      accountLast4: meta.accountLast4,
      from: meta.from ?? first.date,
      to: meta.to ?? txns.at(-1)!.date,
      openingBalance: opening,
      closingBalance: meta.closing,
      txns,
    },
  };
}

/** "Dr", "DR.", "Debit", "DEBIT" → "dr"; the same for credits. */
function sideOf(raw: string): 'cr' | 'dr' | null {
  const s = raw.trim().toLowerCase();
  if (/^(cr|credit)\b/.test(s)) return 'cr';
  if (/^(dr|debit)\b/.test(s)) return 'dr';
  return null;
}

/** "Received from RAVI K Transaction ID …" or "Paid to RAVI K …" → "RAVI K". */
function detailsParty(details: string): string | null {
  return /^(?:Received from|Paid to)\s+(.+?)(?=\s+(?:Transaction ID|UTR|Paid by|Credited to|Debited from)\b|$)/i.exec(details.trim())?.[1]?.trim() || null;
}

function readMeta(format: Format, text: string) {
  const m = format.meta;
  const holder = m.holder?.exec(text)?.[1]?.trim().replace(/[,;]+$/, '') || null;
  const digits = m.account?.exec(text)?.[1]?.replace(/\D/g, '') ?? '';
  const period = m.period?.exec(text);
  const amount = (re?: RegExp) => {
    const match = re?.exec(text);
    const a = parseAmount(match?.at(-1));
    return a ? (a.side === 'dr' ? -Math.abs(a.paise) : a.paise) : null;
  };
  return {
    holderName: holder,
    accountLast4: digits.length >= 4 ? digits.slice(-4) : null,
    from: parseDate(period?.[1]) ?? parseDate(m.from?.exec(text)?.[1]),
    to: parseDate(period?.[2]) ?? parseDate(m.to?.exec(text)?.[1]),
    opening: amount(m.opening),
    closing: amount(m.closing),
  };
}
