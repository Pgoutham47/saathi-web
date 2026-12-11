import { pdfLines, type PdfLine } from '../pdf/text.js';
import type { Format } from './formats.js';
import { findHeader, readTable, recognise, type ReadResult } from './read-table.js';
import { parseDate } from './values.js';

export type FileReadResult = ReadResult | { ok: false; reason: 'needs_password' | 'wrong_password' | 'unreadable'; hint?: 'xlsx' };

export const isPdf = (buf: Buffer) => buf.subarray(0, 1024).includes('%PDF-');

/** Reads a bank or UPI app statement: a PDF (password-locked or not), a CSV, or a tab-separated "XLS" download. */
export async function readStatementFile(buf: Buffer, password?: string): Promise<FileReadResult> {
  if (isPdf(buf)) return readPdf(buf, password);
  if (buf.subarray(0, 2).toString('latin1') === 'PK' || buf.subarray(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0]))) {
    // A real Excel workbook: ask for the CSV (or PDF) download instead.
    return { ok: false, reason: 'unreadable', hint: 'xlsx' };
  }
  const text = buf.toString('utf8').replace(/^﻿/, '');
  if (text.includes('\u0000')) return { ok: false, reason: 'unreadable' };
  return readTable(parseDelimited(text), 'csv');
}

/** CSV or tab-separated text into rows of cells. Handles quoted cells with commas and line breaks inside. */
export function parseDelimited(text: string): string[][] {
  const sample = text.slice(0, 4000);
  const delimiter = (sample.match(/\t/g)?.length ?? 0) > (sample.match(/,/g)?.length ?? 0) / 2 ? '\t' : sample.includes(';') && !sample.includes(',') ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell.trim()) {
      quoted = true;
      cell = '';
    } else if (c === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) rows.push([...row, cell.trim()]);
  return rows;
}

async function readPdf(buf: Buffer, password?: string): Promise<FileReadResult> {
  let lines: PdfLine[];
  try {
    lines = await pdfLines(buf, password);
  } catch (e) {
    const message = (e as Error).message;
    if (message === 'needs-password') return { ok: false, reason: 'needs_password' };
    if (message === 'wrong-password') return { ok: false, reason: 'wrong_password' };
    return { ok: false, reason: 'unreadable' };
  }
  if (!lines.length) return { ok: false, reason: 'unreadable' }; // a scanned image: no text to read
  return readTable(alignPdfLines(lines), 'pdf');
}

/**
 * Turns a PDF's lines into table rows: lines above the headings stay as they are (account holder, period…);
 * below them, each piece of text goes under the heading it sits beneath. Lines without a date that are far from the
 * row above (page footers) are dropped; close ones are a description running onto a second line.
 */
export function alignPdfLines(lines: PdfLine[]): string[][] {
  const plain = lines.map((l) => l.cells.map((c) => c.text));
  const fullText = plain.map((r) => r.join(' ')).join('\n');
  const header = findHeader(plain, fullText);
  if (header.index < 0) return plain;
  const headings = lines[header.index].cells;
  const dateColumn = 'columns' in header ? header.columns.date! : 0;
  if ('format' in header && header.format.pdfRows) {
    const { columns, format } = header;
    return [...plain.slice(0, header.index + 1), ...groupedRows(lines.slice(header.index + 1), headings, plain[header.index].join(' '), dateColumn, columns.narration, format.pdfRows!)];
  }

  const rows: string[][] = plain.slice(0, header.index + 1);
  let last: PdfLine | null = null;
  for (const line of lines.slice(header.index + 1)) {
    const row = headings.map(() => '');
    for (const cell of line.cells) {
      const at = columnFor(cell, headings);
      row[at] = row[at] ? `${row[at]} ${cell.text}` : cell.text;
    }
    const isText = row.join(' ') === plain[header.index].join(' ');
    if (isText) continue;
    if (parseDate(row[dateColumn])) {
      rows.push(row);
      last = line;
    } else if (last && last.page === line.page && last.y - line.y < 16) {
      rows.push(row);
      last = line;
    }
  }
  return rows;
}

/** How far (in points) a description line can be from its dated line in a "middle" layout; further is a footer or notice. */
const MIDDLE_REACH = 80;

/**
 * One row per transaction for statements that write each one over several lines (see Format.pdfRows): the dated
 * line's cells, with the description put together from every line that belongs to it, top to bottom.
 */
function groupedRows(
  lines: PdfLine[],
  headings: { x: number; end: number }[],
  headingText: string,
  dateColumn: number,
  narrationColumn: number | undefined,
  layout: NonNullable<Format['pdfRows']>,
): string[][] {
  const placed = lines
    .map((line) => {
      const row = headings.map(() => '');
      for (const cell of line.cells) {
        const at = columnFor(cell, headings);
        row[at] = row[at] ? `${row[at]} ${cell.text}` : cell.text;
      }
      return { line, row, dated: parseDate(row[dateColumn]) !== null };
    })
    .filter((p) => p.row.join(' ') !== headingText); // the headings again, on a new page
  const dated = placed.filter((p) => p.dated);
  const parts = new Map(dated.map((d) => [d, [d]]));
  let current: (typeof placed)[number] | undefined;
  for (const p of placed) {
    if (p.dated) {
      current = p;
      continue;
    }
    const owner =
      layout.group === 'block'
        ? current
        : dated
            .filter((d) => d.line.page === p.line.page && Math.abs(d.line.y - p.line.y) <= MIDDLE_REACH)
            .sort((a, b) => Math.abs(a.line.y - p.line.y) - Math.abs(b.line.y - p.line.y))[0];
    parts.get(owner!)?.push(p);
  }
  return dated.map((d) => {
    const row = [...d.row];
    if (narrationColumn === undefined) return row;
    const ordered = parts.get(d)!.sort((a, b) => a.line.page - b.line.page || b.line.y - a.line.y);
    row[narrationColumn] = ordered.map((p) => p.row[narrationColumn].trim()).filter(Boolean).join(layout.join);
    return row;
  });
}

function columnFor(cell: { x: number; end: number }, headings: { x: number; end: number }[]) {
  let best = 0;
  let bestScore = -Infinity;
  headings.forEach((h, i) => {
    const overlap = Math.min(cell.end, h.end) - Math.max(cell.x, h.x);
    const distance = Math.abs((cell.x + cell.end) / 2 - (h.x + h.end) / 2);
    const score = overlap > 0 ? 1000 + overlap : -distance;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

export { recognise };
