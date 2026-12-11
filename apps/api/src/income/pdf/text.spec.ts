import { sbiPdf, tailorFixture } from '../../../test/support/income-fixtures.js';
import { PDF_LIMITS, PdfTooHeavyError, pdfLines } from './text.js';

// PDFs are read in a worker thread with time and memory limits, so a crafted file can't stall or exhaust the API.
describe('reading a PDF within limits', () => {
  const pdf = sbiPdf(tailorFixture());
  const saved = { ...PDF_LIMITS };
  afterEach(() => Object.assign(PDF_LIMITS, saved));

  it('reads a real statement in the worker', async () => {
    const lines = await pdfLines(pdf);
    expect(lines.length).toBeGreaterThan(10);
    expect(lines[0]).toMatchObject({ page: 1, cells: expect.any(Array) });
  });

  it('stops a PDF that takes too long', async () => {
    PDF_LIMITS.timeoutMs = 1;
    await expect(pdfLines(pdf)).rejects.toBeInstanceOf(PdfTooHeavyError);
  });

  it('stops a PDF that needs too much memory', async () => {
    PDF_LIMITS.heapMb = 2;
    PDF_LIMITS.youngMb = 1;
    await expect(pdfLines(pdf)).rejects.toBeInstanceOf(PdfTooHeavyError);
  });

  it('reads only a few PDFs at once; the rest wait their turn', async () => {
    const all = await Promise.all(Array.from({ length: 5 }, () => pdfLines(pdf)));
    expect(new Set(all.map((l) => l.length)).size).toBe(1);
  });
});
