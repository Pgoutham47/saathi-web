import { readStatementFile } from './read-file.js';
import { MAX_ROWS, readTable } from './read-table.js';
import { parseAmount } from './values.js';

// A statement is uploaded by anyone signed in, so reading it must stay fast whatever is inside.
describe('reading a hostile statement', () => {
  it('reads the side of an amount in every usual form', () => {
    expect(parseAmount('500.00 (Cr)')).toEqual({ paise: 50_000, side: 'cr' });
    expect(parseAmount('1,25,000.50 Dr')).toEqual({ paise: 12_500_050, side: 'dr' });
    expect(parseAmount('300Cr.')).toEqual({ paise: 30_000, side: 'cr' });
    expect(parseAmount('45.00')).toEqual({ paise: 4_500, side: null });
  });

  it('does not hang on a long cell of spaces (it took minutes before)', () => {
    const started = Date.now();
    expect(parseAmount(`a${' '.repeat(50_000)}x`)).toBeNull();
    expect(Date.now() - started).toBeLessThan(500);
  });

  it('reads a CSV with a huge cell quickly', async () => {
    const csv = `Txn Date,Value Date,Description,Ref No./Cheque No.,Debit,Credit,Balance\n,,${'x '.repeat(200_000)},,,,\n`;
    const started = Date.now();
    await readStatementFile(Buffer.from(csv));
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  it('refuses a statement with more rows than any real one', () => {
    const rows = Array.from({ length: MAX_ROWS + 1 }, () => ['01-06-2026', 'UPI', '1.00']);
    expect(readTable(rows, 'csv')).toEqual({ ok: false, reason: 'unreadable' });
  });
});
