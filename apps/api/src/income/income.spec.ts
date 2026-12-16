import { X509Certificate } from 'node:crypto';
import { makeSelfSigned, makeTestSigner, type TestSigner } from '../../test/support/income-pdf.js';
import {
  canaraCsv,
  demoBankCsv,
  canaraPassbookPdf,
  hdfcCsv,
  karnatakaBankCsv,
  kotakCsv,
  money,
  parseCsvRows,
  phonepeAppPdf,
  phonepeCsv,
  sbiPdf,
  sbiXls,
  tailorFixture,
  TAILOR,
  toCsv,
  unionCsv,
  type Fixture,
} from '../../test/support/income-fixtures.js';
import { summarize, type SummaryDoc } from './analysis/summary.js';
import { isPdf, readStatementFile } from './parse/read-file.js';
import { namesMatch, parseAmount, parseDate, sameName } from './parse/values.js';
import { checkPdfSignature } from './pdf/signature.js';
import type { ParsedStatement } from './types.js';

let signer: TestSigner;
let trusted: X509Certificate[];
let fx: Fixture;

beforeAll(() => {
  signer = makeTestSigner('State Bank of India');
  trusted = [new X509Certificate(signer.ca.pem)];
  fx = tailorFixture();
});

async function read(buf: Buffer, password?: string): Promise<ParsedStatement> {
  const r = await readStatementFile(buf, password);
  if (!r.ok) throw new Error(`not read: ${JSON.stringify(r)}`);
  return r.statement;
}

async function doc(buf: Buffer, id = 'd1', passbookLast4: string | null = TAILOR.last4): Promise<SummaryDoc> {
  const parsed = await read(buf);
  return {
    id,
    kind: parsed.source === 'bank' ? 'bank_statement' : 'upi_statement',
    status: 'read',
    parsed,
    signature: isPdf(buf) ? checkPdfSignature(buf, trusted) : { state: 'not_pdf' },
    passbookLast4,
    createdAt: new Date(),
  };
}

const summary = (docs: SummaryDoc[], existingLoanMonthlyCost = 0, monthlyExpenses: number | null = 0) => summarize(docs, { applicantName: TAILOR.applicantName, existingLoanMonthlyCost, monthlyExpenses });
const ids = (s: ReturnType<typeof summary>) => s.reasons.map((r) => r.id);

describe('reading values', () => {
  it('amounts the Indian way', () => {
    expect(parseAmount('1,25,000.50')).toEqual({ paise: 12500050, side: null });
    expect(parseAmount('500.00 (Cr)')).toEqual({ paise: 50000, side: 'cr' });
    expect(parseAmount('45.00Dr')).toEqual({ paise: 4500, side: 'dr' });
    expect(parseAmount('Rs. 300')).toEqual({ paise: 30000, side: null });
    expect(parseAmount('-')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
  });

  it('dates, day first', () => {
    expect(parseDate('1 Jun 2026')).toBe('2026-06-01');
    expect(parseDate('01-06-2026 10:15:00')).toBe('2026-06-01');
    expect(parseDate('05/11/26')).toBe('2026-11-05');
    expect(parseDate('2026-06-30 11:00:00')).toBe('2026-06-30');
    expect(parseDate('Dec 07, 2026')).toBe('2026-12-07');
    expect(parseDate('09 Nov, 2026')).toBe('2026-11-09');
    expect(parseDate('31/02/2026')).toBeNull();
  });

  it('names', () => {
    expect(namesMatch('MRS. LAKSHMI DEVI R', 'Lakshmi Devi R')).toBe(true);
    expect(namesMatch('LAKSHMI D R', 'Lakshmi Devi R')).toBe(true);
    expect(namesMatch('RAMESH K', 'Lakshmi Devi R')).toBe(false);
    // A customer with the same first name is not the owner moving her own money.
    expect(sameName('LAKSHMI R', 'MRS LAKSHMI DEVI R')).toBe(false);
    expect(sameName('LAKSHMI DEVI R', 'MRS LAKSHMI DEVI R')).toBe(true);
  });
});

describe('bank formats', () => {
  const formats: [string, () => Buffer, string][] = [
    ['SBI (Excel download)', () => sbiXls(fx), 'sbi-csv'],
    ['SBI (PDF e-statement)', () => sbiPdf(fx, { signer }), 'sbi-pdf'],
    ['Canara Bank', () => canaraCsv(fx), 'canara-csv'],
    ['Demo Bank (made up, for demos)', () => demoBankCsv(fx), 'demo-csv'],
    ['Canara Bank (e-passbook PDF)', () => canaraPassbookPdf(fx), 'canara-pdf'],
    ['Karnataka Bank', () => karnatakaBankCsv(fx), 'karnataka-bank-csv'],
    ['Union Bank of India', () => unionCsv(fx), 'union-csv'],
    ['HDFC Bank', () => hdfcCsv(fx), 'hdfc-csv'],
    ['Kotak (newest first)', () => kotakCsv(fx), 'kotak-csv'],
  ];

  it.each(formats)('%s gives the right monthly income and weakest month', async (_, make, format) => {
    const d = await doc(make());
    expect(d.parsed!.format).toBe(format);
    expect(d.parsed!.accountLast4).toBe(TAILOR.last4);
    expect(d.parsed!.txns).toHaveLength(fx.events.length);
    expect(d.parsed!.from).toBe(fx.from);
    expect(d.parsed!.to).toBe(fx.to);
    const s = summary([d]);
    expect(s.monthlyIncome).toBe(fx.expected.monthlyIncome);
    expect(s.weakestMonth).toEqual(fx.expected.weakestMonth);
    expect(s.months.map((m) => m.income)).toEqual([41200, 38600, 29400, 36800, 44100, 39900]);
    // Not income: own transfer ₹15,000, loan ₹25,000, refund, reversal, interest.
    expect(Object.fromEntries(s.removed.map((r) => [r.reason, r.amount]))).toEqual({ own_transfer: 15000, loan: 25000, refund: 899, reversal: 1200, interest: 313 });
    expect(s.payers).toBeGreaterThan(50);
    expect(ids(s)).toEqual(expect.arrayContaining(['balances_ok', 'name_ok', 'account_ok', 'recent_ok', 'months_ok', 'payers_ok', 'round_trip_none', 'not_profit']));
  });

  it('a bank we cannot read yet is named', async () => {
    const text = 'Bank of Baroda\nAccount Holder : X\n\nTran Date,Narration,Withdrawal,Deposit,Balance\n01/06/2026,UPI/abc,,100.00,100.00\n';
    expect(await readStatementFile(Buffer.from(text))).toEqual({ ok: false, reason: 'unsupported', institution: 'Bank of Baroda' });
    expect(await readStatementFile(Buffer.from('hello, world\n'))).toMatchObject({ ok: false, reason: 'unreadable' });
    expect(await readStatementFile(Buffer.from('PK\x03\x04 xlsx'))).toEqual({ ok: false, reason: 'unreadable', hint: 'xlsx' });
  });
});

describe('trust', () => {
  it('a signed SBI e-statement from a trusted authority: high trust, safe amounts from the weakest month', async () => {
    const s = summary([await doc(sbiPdf(fx, { signer }))]);
    expect(s.trust).toBe('high');
    expect(ids(s)[0]).toBe('source_signed');
    // 20% of ₹29,400 = ₹5,880 → ₹5,800; 36 months at 12%.
    expect(s.safeInstalment).toBe(5800);
    expect(s.safeLoanAmount).toBe(174000);
    expect(s.assumptions).toMatchObject({ instalmentSharePercent: 20, ratePercent: 12, months: 36 });
  });

  it('withholds an estimate until expenses are known, and caps it at the smallest monthly surplus', async () => {
    const docs = [await doc(sbiPdf(fx, { signer }))];
    expect(summary(docs, 0, null).safeInstalment).toBeNull();
    expect(summary(docs, 0, 28_900).safeInstalment).toBe(500);
    expect(summary(docs, 0, 30_000).safeInstalment).toBe(0);
  });

  it('uses recorded spending when it exceeds the expenses entered by the owner', async () => {
    const bank = await doc(phonepeCsv(fx));
    const parsed = bank.parsed!;
    const first = parsed.txns[0];
    parsed.txns.push({ ...first, date: fx.expected.weakestMonth.month + '-15', direction: 'out', amount: 10_000_000, partyKey: null, nonIncome: null });
    const result = summary([bank]);
    expect(result.safeInstalment).toBe(0);
  });

  it('existing loans come off the safe instalment', async () => {
    const s = summary([await doc(sbiPdf(fx, { signer }))], 1200);
    expect(s.safeInstalment).toBe(4600);
    expect(ids(s)).toContain('existing_loans');
  });

  it('an unsigned CSV is medium; without the passbook digits the account is not checked', async () => {
    const s = summary([await doc(canaraCsv(fx), 'd1', null)]);
    expect(s.trust).toBe('medium');
    expect(ids(s)).toEqual(expect.arrayContaining(['source_unsigned', 'account_unknown']));
    expect(s.safeInstalment).toBe(4400); // 15% of ₹29,400
  });

  it('a signature from a certificate nobody vouches for is not "high"', async () => {
    const fake = makeSelfSigned('State Bank of India');
    const d = await doc(sbiPdf(fx, { signer: fake }));
    expect(d.signature).toMatchObject({ state: 'valid', chain: 'untrusted' });
    const s = summary([d]);
    expect(s.trust).toBe('medium');
    expect(ids(s)).toContain('source_signed_unchecked');
  });

  it("someone else's statement is low trust", async () => {
    const s = summarize([await doc(sbiXls(fx))], { applicantName: 'Ramesh Kumar', existingLoanMonthlyCost: 0 });
    expect(s.trust).toBe('low');
    expect(ids(s)).toContain('name_mismatch');
  });

  it('a short history is capped at medium even when signed', async () => {
    const short = tailorFixture({ income: [30000, 32000, 31000, 33000] });
    const s = summary([await doc(sbiPdf(short, { signer }))]);
    expect(s.trust).toBe('medium');
    expect(ids(s)).toContain('months_short');
  });
});

describe('an edited copy is caught', () => {
  it('one amount changed in the signed PDF: the signature breaks, the summary is not usable', async () => {
    const pdf = sbiPdf(fx, { signer });
    const target = fx.events.find((e) => e.kind === 'neft_in')!;
    const original = money(target.amount); // "4,800.00"
    const at = pdf.indexOf(`(${original}) Tj`, 0, 'latin1');
    expect(at).toBeGreaterThan(0);
    const edited = Buffer.from(pdf);
    edited.write(`(${original.replace('4', '9')}) Tj`, at, 'latin1');

    const d = await doc(edited);
    expect(d.signature).toMatchObject({ state: 'invalid', problem: 'digest_mismatch' });
    const s = summary([d]);
    expect(s.trust).toBe('not_usable');
    expect(s.safeInstalment).toBeNull();
    expect(s.monthlyIncome).toBeNull();
    expect(s.months).toEqual([]);
    expect(ids(s)).toEqual(expect.arrayContaining(['signature_broken', 'balances_broken']));
    expect(s.reasons.find((r) => r.id === 'balances_broken')!.text.kn).toContain('ಬ್ಯಾಲೆನ್ಸ್');
  });

  it('the PDF re-made without a signature and with a bigger amount: the balances give it away', async () => {
    const events = fx.events.map((e) => (e.kind === 'neft_in' && e.date === `${fx.months[2]}-10` ? { ...e, amount: e.amount + 2000000 } : e));
    const d = await doc(sbiPdf(fx, { events, producer: 'iLovePDF' }));
    expect(d.signature).toMatchObject({ state: 'none', editedWith: 'iLovePDF' });
    const s = summary([d]);
    expect(s.trust).toBe('not_usable');
    expect(s.reasons.find((r) => r.id === 'balances_broken')!.values).toEqual({ rows: 1, date: `${fx.months[2]}-10` });
    expect(ids(s)).toContain('edited_with');
  });

  it('one credit changed in the CSV: the balances give it away', async () => {
    const rows = parseCsvRows(canaraCsv(fx));
    const row = rows.find((r) => r[3]?.startsWith('NEFT CR'))!;
    row[6] = money(Number(row[6].replace(/,/g, '').replace('.', '')) + 1000000);
    const s = summary([await doc(toCsv(rows))]);
    expect(s.trust).toBe('not_usable');
    expect(ids(s)).toContain('balances_broken');
  });
});

describe('real-business checks', () => {
  it('money going round is flagged and not counted', async () => {
    const round = tailorFixture({ roundTrip: true });
    const s = summary([await doc(sbiPdf(round, { signer }))]);
    expect(s.removed.find((r) => r.reason === 'round_trip')).toEqual({ reason: 'round_trip', count: 3, amount: 40000 * 3 + 2500 * (1 + 3 + 4) });
    // The real business income is unchanged.
    expect(s.monthlyIncome).toBe(round.expected.monthlyIncome);
    expect(s.reasons.find((r) => r.id === 'round_trip')!.tone).toBe('warn');
    // More than 10% of the money went round: one level down.
    expect(s.trust).toBe('medium');
  });

  it('a sudden jump just before applying is flagged; the steady months are used', async () => {
    const jumpy = tailorFixture({ income: [30000, 31000, 29000, 30000, 30000, 62000] });
    const s = summary([await doc(sbiXls(jumpy))]);
    expect(s.months.at(-1)).toMatchObject({ income: 62000, steady: false });
    expect(s.monthlyIncome).toBe(30000);
    expect(s.weakestMonth!.income).toBe(29000);
    expect(ids(s)).toContain('jump');
  });

  it('a few big payers are flagged', async () => {
    const few = tailorFixture({ income: [30000, 30000, 30000, 30000, 30000, 30000] });
    const big = ['VINAY TRADERS', 'GANESH STORES', 'SRI DURGA SILKS'];
    const events = few.events.map((e, i) => (e.kind === 'upi_in' ? { ...e, party: big[i % 3] } : e));
    const s = summary([await doc(sbiPdf(few, { signer, events }))]);
    expect(s.payers).toBeLessThan(10);
    expect(ids(s)).toContain('payers_few');
  });
});

describe('UPI app statement', () => {
  it('payments found in the bank statement: cross-check passes', async () => {
    const s = summary([await doc(sbiPdf(fx, { signer })), await doc(phonepeCsv(fx), 'upi')]);
    expect(s.checks.upi.find((c) => c.id === 'upi_match')).toMatchObject({ result: 'pass', values: { percent: 100 } });
    expect(ids(s)).toContain('upi_match_ok');
    expect(s.trust).toBe('high');
  });

  it('payments the bank never got: cross-check fails', async () => {
    const s = summary([await doc(sbiPdf(fx, { signer })), await doc(phonepeCsv(fx, 200), 'upi')]);
    expect(s.checks.upi.find((c) => c.id === 'upi_match')!.result).toBe('fail');
    expect(s.trust).toBe('medium');
  });

  it("the PhonePe app's own statement: payments received are income, payments made are not", async () => {
    const upi = await doc(phonepeAppPdf(fx), 'upi');
    const received = fx.events.filter((e) => e.kind === 'upi_in' && e.party !== 'VINAY TRADERS');
    const ins = upi.parsed!.txns.filter((t) => t.direction === 'in');
    expect(upi.parsed!).toMatchObject({ format: 'phonepe-app-pdf', institution: 'PhonePe', from: fx.from, to: fx.to });
    expect(ins).toHaveLength(received.length);
    expect(ins.reduce((s, t) => s + t.amount, 0)).toBe(received.reduce((s, e) => s + e.amount, 0));
    expect(upi.parsed!.txns.filter((t) => t.direction === 'out')).toHaveLength(fx.events.filter((e) => e.kind === 'upi_out').length);
    expect(ins.every((t) => /^\d{12}$/.test(t.ref ?? '') && t.partyKey)).toBe(true);

    const s = summary([await doc(canaraPassbookPdf(fx)), upi]);
    expect(s.checks.upi.find((c) => c.id === 'upi_match')).toMatchObject({ result: 'pass', values: { percent: 100 } });
  });

  it('a UPI statement alone gives low trust', async () => {
    const s = summary([await doc(phonepeCsv(fx), 'upi')]);
    expect(s.source).toBe('upi_statement');
    expect(s.trust).toBe('low');
    expect(s.months).toHaveLength(6);
  });

  it('photos alone: supporting proof, no figures', () => {
    const s = summarize([{ id: 'p', kind: 'photo', status: 'stored', parsed: null, signature: null, passbookLast4: null, createdAt: new Date() }], { applicantName: null, existingLoanMonthlyCost: 0 });
    expect(s).toMatchObject({ status: 'photos_only', trust: 'low', monthlyIncome: null });
    expect(ids(s)).toEqual(['photos']);
  });
});

describe('PDF signature', () => {
  it('bytes added after signing are caught', () => {
    const pdf = sbiPdf(fx, { signer });
    expect(checkPdfSignature(pdf, trusted)).toMatchObject({ state: 'valid', chain: 'trusted' });
    expect(checkPdfSignature(pdf, null)).toMatchObject({ state: 'valid', chain: 'unchecked' });
    const appended = Buffer.concat([pdf, Buffer.from('99 0 obj\n<< /Producer (x) >>\nendobj\n')]);
    expect(checkPdfSignature(appended, trusted)).toMatchObject({ state: 'invalid', problem: 'changed_after_signing' });
  });
});
