import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { Worker } from 'node:worker_threads';

/** One line of a PDF page: its pieces of text, left to right, each with where it starts and ends. */
export interface PdfLine {
  page: number;
  y: number;
  cells: { x: number; end: number; text: string }[];
}

export class PdfPasswordError extends Error {
  constructor(public readonly wrong: boolean) {
    super(wrong ? 'wrong-password' : 'needs-password');
  }
}

/** The PDF took too long or too much memory to read: it is treated as unreadable, and the server is unharmed. */
export class PdfTooHeavyError extends Error {
  constructor(why: 'time' | 'memory') {
    super(`pdf-too-heavy:${why}`);
  }
}

const require = createRequire(import.meta.url);
const STANDARD_FONTS = `${join(dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts')}/`;
const PDFJS = import.meta.resolve('pdfjs-dist/legacy/build/pdf.mjs');
const MAX_PAGES = 60;

/** Limits for reading one PDF. A bank statement of 60 pages reads in a few seconds with well under this memory. */
export const PDF_LIMITS = { timeoutMs: 30_000, heapMb: 384, youngMb: 48, stackMb: 4, atOnce: 2 };

/**
 * Runs in a worker thread with its own memory limit, so a crafted PDF can't exhaust the API's memory or block it:
 * the worker is stopped after the time limit, and its memory is capped. Plain JavaScript (no imports of our code),
 * so it runs the same in development, tests and the built app.
 */
const WORKER = `
const { parentPort, workerData } = require('node:worker_threads');
(async () => {
  const { getDocument } = await import(workerData.pdfjs);
  const task = getDocument({
    data: workerData.data,
    password: workerData.password,
    disableFontFace: true,
    useSystemFonts: false,
    standardFontDataUrl: workerData.fonts,
    verbosity: 0,
    // Skip XFA forms (pdfjs 6 no longer compiles fonts with eval, so there is no eval switch to turn off).
    enableXfa: false,
  });
  let doc;
  try {
    doc = await task.promise;
  } catch (e) {
    parentPort.postMessage({ error: (e && e.name) || 'Error' });
    return;
  }
  try {
    const pages = [];
    for (let p = 1; p <= Math.min(doc.numPages, workerData.maxPages); p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const items = [];
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        items.push([item.transform[4], item.transform[5], item.width, item.str]);
      }
      pages.push(items);
      page.cleanup();
    }
    parentPort.postMessage({ pages });
  } finally {
    await task.destroy();
  }
})().catch((e) => parentPort.postMessage({ error: (e && e.name) || 'Error' }));
`;

type Item = [x: number, y: number, width: number, str: string];

let running = 0;
const waiting: (() => void)[] = [];

/** At most PDF_LIMITS.atOnce PDFs are read at the same time; the rest wait their turn. */
async function turn<T>(work: () => Promise<T>): Promise<T> {
  if (running >= PDF_LIMITS.atOnce) await new Promise<void>((resolve) => waiting.push(resolve));
  running++;
  try {
    return await work();
  } finally {
    running--;
    waiting.shift()?.();
  }
}

function extract(data: Buffer, password?: string): Promise<Item[][]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER, {
      eval: true,
      workerData: { data: new Uint8Array(data), password, fonts: STANDARD_FONTS, pdfjs: PDFJS, maxPages: MAX_PAGES },
      resourceLimits: { maxOldGenerationSizeMb: PDF_LIMITS.heapMb, maxYoungGenerationSizeMb: PDF_LIMITS.youngMb, stackSizeMb: PDF_LIMITS.stackMb },
    });
    let settled = false;
    const done = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
      void worker.terminate();
    };
    const timer = setTimeout(() => done(() => reject(new PdfTooHeavyError('time'))), PDF_LIMITS.timeoutMs);
    worker.on('message', (m: { pages?: Item[][]; error?: string }) =>
      done(() => {
        if (m.pages) return resolve(m.pages);
        if (m.error === 'PasswordException') return reject(new PdfPasswordError(!!password));
        reject(new Error('pdf-unreadable'));
      }),
    );
    worker.on('error', (e: NodeJS.ErrnoException) => done(() => reject(e.code === 'ERR_WORKER_OUT_OF_MEMORY' ? new PdfTooHeavyError('memory') : e)));
    worker.on('exit', () => done(() => reject(new PdfTooHeavyError('memory'))));
  });
}

/**
 * Reads the text of a PDF as lines, top to bottom, the way a person sees the table.
 * A password (bank e-statements are often locked with one) is used only to open the file, never kept.
 * The reading itself runs in a worker thread with time and memory limits (PDF_LIMITS).
 */
export async function pdfLines(data: Buffer, password?: string): Promise<PdfLine[]> {
  const pages = await turn(() => extract(data, password));
  const lines: PdfLine[] = [];
  pages.forEach((items, i) => {
    const p = i + 1;
    const pieces = items.map(([x, y, width, text]) => ({ x, y, end: x + width, text }));
    // Top to bottom, then left to right; pieces within 2 points of each other's height are one line.
    pieces.sort((a, b) => b.y - a.y || a.x - b.x);
    const pageLines: PdfLine[] = [];
    for (const piece of pieces) {
      const line = pageLines.find((l) => Math.abs(l.y - piece.y) <= 2);
      if (line) line.cells.push(piece);
      else pageLines.push({ page: p, y: piece.y, cells: [piece] });
    }
    for (const line of pageLines) {
      line.cells.sort((a, b) => a.x - b.x);
      line.cells = mergeClose(line.cells);
    }
    lines.push(...pageLines);
  });
  return lines;
}

/** Joins pieces that sit right next to each other (one word split in two, or words of one cell). */
function mergeClose(cells: { x: number; end: number; text: string }[]) {
  const out: { x: number; end: number; text: string }[] = [];
  for (const c of cells) {
    const last = out.at(-1);
    if (last && c.x - last.end < 3) {
      last.text += c.x - last.end > 0.8 && !last.text.endsWith(' ') ? ` ${c.text}` : c.text;
      last.end = c.end;
    } else out.push({ x: c.x, end: c.end, text: c.text.trim() ? c.text : c.text });
  }
  return out.map((c) => ({ ...c, text: c.text.trim() }));
}
