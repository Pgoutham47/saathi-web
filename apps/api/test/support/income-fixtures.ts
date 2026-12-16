/**
 * Test statements for phase 2: six months of a made-up tailoring shop in Kolar, written out the way each bank and
 * UPI app lays out its downloads. Every name, account number and reference here is invented.
 *
 * The month-by-month business income is fixed (`TAILOR_INCOME`), so tests know the right answer:
 * monthly income = the average, weakest month = the smallest. Loans, refunds, reversals, interest and own transfers
 * are mixed in and must not be counted.
 */
import { parseDelimited } from '../../src/income/parse/read-file.js';
import { buildPdf, type PdfText, type TestSigner } from './income-pdf.js';

/** Business income (rupees) in each of the six months, oldest first. */
export const TAILOR_INCOME = [41200, 38600, 29400, 36800, 44100, 39900];
export const TAILOR = {
  holder: 'MRS. LAKSHMI DEVI R',
  /** How the applicant writes her name in Saathi. */
  applicantName: 'Lakshmi Devi R',
  account: '40123456789',
  last4: '6789',
};

export type Kind =
  | 'upi_in'
  | 'neft_in'
  | 'cash_in'
  | 'own_in'
  | 'loan_in'
  | 'refund_in'
  | 'reversal_in'
  | 'interest_in'
  | 'upi_out'
  | 'atm_out'
  | 'charges_out'
  | 'emi_out';

export interface Event {
  date: string;
  kind: Kind;
  /** Paise. */
  amount: number;
  party?: string;
  vpa?: string;
  bank?: string;
  ref: string;
  note?: string;
  /** Paise, filled in after sorting. */
  balance: number;
}

export interface Fixture {
  from: string;
  to: string;
  months: string[];
  opening: number;
  events: Event[];
  expected: { monthlyIncome: number; weakestMonth: { month: string; income: number } };
}

// A small seeded random generator, so every run makes the same statement.
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = ['RAMESH', 'SUMA', 'GEETHA', 'MANJULA', 'RAVI', 'ANITHA', 'PRAKASH', 'SHWETHA', 'NAGARAJ', 'KAVYA', 'SURESH', 'ROOPA', 'MAHESH', 'DEEPA', 'GIRISH', 'PADMA', 'VENKATESH', 'ASHA', 'NAVEEN', 'REKHA', 'SHIVU', 'BHAGYA', 'CHANDRU', 'MEENA', 'HARISH', 'SAVITHA', 'KIRAN', 'USHA', 'ANAND', 'VANI'];
const LAST = ['K', 'M', 'S', 'N', 'G', 'B', 'H', 'P'];
const HANDLES = [
  ['okaxis', 'UTIB'],
  ['ybl', 'YESB'],
  ['okhdfcbank', 'HDFC'],
  ['oksbi', 'SBIN'],
  ['paytm', 'PYTM'],
  ['ibl', 'ICIC'],
];
const SUPPLIERS = ['SRI VENKATESHWARA TEXTILES', 'KOLAR CLOTH CENTRE', 'SAI THREAD AND BUTTONS', 'MANJUNATH S'];

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** The months ending with the last full month before `today` (so the statement is always recent). */
export function lastMonths(count: number, today = new Date()) {
  const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0));
  const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - count + 1, 1));
  const months: string[] = [];
  for (let d = new Date(start); d <= end; d.setUTCMonth(d.getUTCMonth() + 1)) months.push(iso(d).slice(0, 7));
  return { from: iso(start), to: iso(end), months };
}

export interface FixtureOptions {
  income?: number[];
  /** Add money going round: big sums in from one trader and straight back out to him. */
  roundTrip?: boolean;
  today?: Date;
  seed?: number;
}

export function tailorFixture(options: FixtureOptions = {}): Fixture {
  const income = options.income ?? TAILOR_INCOME;
  const rand = random(options.seed ?? 42);
  const pick = <T>(list: T[]) => list[Math.floor(rand() * list.length)];
  const { from, to, months } = lastMonths(income.length, options.today);
  let refNo = 610_000_000_000;
  const ref = () => String((refNo += 1 + Math.floor(rand() * 97)));
  const customers = Array.from({ length: 140 }, (_, i) => {
    const name = `${FIRST[i % FIRST.length]} ${LAST[Math.floor(i / FIRST.length) % LAST.length]}`;
    const [handle, bank] = HANDLES[i % HANDLES.length];
    return { name, vpa: `${name.split(' ')[0].toLowerCase()}${100 + i}@${handle}`, bank };
  });

  const events: Omit<Event, 'balance'>[] = [];
  const day = (month: string, max = 28) => `${month}-${String(1 + Math.floor(rand() * max)).padStart(2, '0')}`;

  months.forEach((month, m) => {
    // Business income, adding up exactly to this month's figure.
    let left = income[m] * 100;
    const school = m % 2 === 0 ? 480000 : 0; // uniform orders paid by NEFT every other month
    if (school) {
      events.push({ date: `${month}-10`, kind: 'neft_in', amount: school, party: 'GOVT HIGH SCHOOL KOLAR', bank: 'CNRB0001234', ref: `N${ref()}` });
      left -= school;
    }
    const cash = 150000;
    events.push({ date: `${month}-15`, kind: 'cash_in', amount: cash, ref: '' });
    left -= cash;
    while (left > 0) {
      let amount = (15 + Math.floor(rand() * 220)) * 1000; // ₹150 to ₹2,340
      if (left - amount < 15000) amount = left;
      const c = pick(customers);
      events.push({ date: day(month), kind: 'upi_in', amount, party: c.name, vpa: c.vpa, bank: c.bank, ref: ref() });
      left -= amount;
    }

    // Spending: cloth, rent, power, cash, the MFI instalment.
    events.push({ date: `${month}-05`, kind: 'upi_out', amount: 600000, party: 'MANJUNATH S', vpa: 'manjunath.s@oksbi', bank: 'SBIN', ref: ref(), note: 'Shop rent' });
    events.push({ date: `${month}-07`, kind: 'upi_out', amount: 85000 + m * 3000, party: 'BESCOM', vpa: 'bescom@ybl', bank: 'YESB', ref: ref(), note: 'Electricity' });
    for (let i = 0; i < 4; i++) {
      events.push({ date: day(month), kind: 'upi_out', amount: Math.round(income[m] * (0.05 + rand() * 0.04)) * 100, party: pick(SUPPLIERS.slice(0, 3)), vpa: 'textiles@okaxis', bank: 'UTIB', ref: ref(), note: 'Cloth' });
    }
    events.push({ date: `${month}-20`, kind: 'atm_out', amount: 500000, ref: '' });
    events.push({ date: `${month}-25`, kind: 'emi_out', amount: 230000, party: 'UJJIVAN SFB', ref: `N${ref()}` });
    if (m % 3 === 2) events.push({ date: `${month}-28`, kind: 'charges_out', amount: 1770, ref: '' });
  });

  // Money that is not income.
  events.push({ date: `${months[1]}-12`, kind: 'own_in', amount: 1500000, party: 'LAKSHMI DEVI R', ref: ref() });
  events.push({ date: `${months[2]}-03`, kind: 'loan_in', amount: 2500000, party: 'UJJIVAN SFB', bank: 'UJVN0000001', ref: `N${ref()}` });
  events.push({ date: `${months[3]}-18`, kind: 'refund_in', amount: 89900, party: 'AMAZON SELLER SVCS', vpa: 'amazon@apl', bank: 'UTIB', ref: ref() });
  events.push({ date: `${months[4]}-09`, kind: 'reversal_in', amount: 120000, party: 'SAI THREAD AND BUTTONS', vpa: 'saithread@ybl', bank: 'YESB', ref: ref() });
  events.push({ date: `${months[3]}-30`, kind: 'interest_in', amount: 31250, ref: '' });

  if (options.roundTrip) {
    for (const m of [1, 3, 4]) {
      const amount = 4000000 + m * 250000;
      events.push({ date: `${months[m]}-11`, kind: 'upi_in', amount, party: 'VINAY TRADERS', vpa: 'vinaytraders@okhdfcbank', bank: 'HDFC', ref: ref() });
      events.push({ date: `${months[m]}-13`, kind: 'upi_out', amount: amount - 50000, party: 'VINAY TRADERS', vpa: 'vinaytraders@okhdfcbank', bank: 'HDFC', ref: ref(), note: 'Return' });
    }
  }

  // Oldest first, money in before money out on the same day; balances run from the opening balance.
  events.sort((a, b) => a.date.localeCompare(b.date) || (a.kind.endsWith('_in') ? 0 : 1) - (b.kind.endsWith('_in') ? 0 : 1));
  const opening = 845025;
  let balance = opening;
  const withBalance = events.map((e) => {
    balance += e.kind.endsWith('_in') ? e.amount : -e.amount;
    return { ...e, balance };
  });
  if (withBalance.some((e) => e.balance < 0)) throw new Error('fixture went overdrawn: change the spending');

  const weakest = income.indexOf(Math.min(...income));
  return {
    from,
    to,
    months,
    opening,
    events: withBalance,
    expected: {
      monthlyIncome: Math.round(income.reduce((s, v) => s + v, 0) / income.length),
      weakestMonth: { month: months[weakest], income: income[weakest] },
    },
  };
}

// ---------------------------------------------------------------------------
// Writing it out in each bank's layout

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const [y, m, d] = [(s: string) => s.slice(0, 4), (s: string) => s.slice(5, 7), (s: string) => s.slice(8, 10)];
const dates = {
  sbi: (s: string) => `${Number(d(s))} ${MON[Number(m(s)) - 1]} ${y(s)}`,
  dash: (s: string) => `${d(s)}-${m(s)}-${y(s)}`,
  slash: (s: string) => `${d(s)}/${m(s)}/${y(s)}`,
  short: (s: string) => `${d(s)}/${m(s)}/${y(s).slice(2)}`,
};
export const money = (paise: number) => {
  const [w, f] = (Math.abs(paise) / 100).toFixed(2).split('.');
  return `${Number(w).toLocaleString('en-IN')}.${f}`;
};
const isIn = (e: Event) => e.kind.endsWith('_in');

type Style = 'sbi' | 'canara' | 'hdfc';

export function narration(e: Event, style: Style): string {
  const who = e.party ?? '';
  switch (e.kind) {
    case 'upi_in':
      return style === 'sbi'
        ? `BY TRANSFER-UPI/CR/${e.ref}/${who}/${e.bank}/${e.vpa}/Payment fr--`
        : style === 'hdfc'
          ? `UPI-${who}-${e.vpa}-${e.bank}0000123-${e.ref}-PAYMENT`
          : `UPI/CR/${e.ref}/${who}/${e.bank}/${e.vpa}/UPI`;
    case 'upi_out':
      return style === 'sbi'
        ? `TO TRANSFER-UPI/DR/${e.ref}/${who}/${e.bank}/${e.vpa}/${e.note}--`
        : style === 'hdfc'
          ? `UPI-${who}-${e.vpa}-${e.bank}0000456-${e.ref}-${e.note?.toUpperCase()}`
          : `UPI/DR/${e.ref}/${who}/${e.bank}/${e.vpa}/${e.note}`;
    case 'neft_in':
      return style === 'sbi' ? `BY TRANSFER-NEFT*${e.bank}*${e.ref}*${who}--` : `NEFT CR-${e.bank}-${who}-${e.ref}`;
    case 'cash_in':
      return style === 'sbi' ? 'CASH DEPOSIT-CASH DEPOSIT SELF--' : 'CASH DEPOSIT BY SELF';
    case 'own_in':
      return style === 'sbi' ? `BY TRANSFER-INB IMPS/P2A/${e.ref}/${who}/OWN A/C--` : `IMPS-${e.ref}-${who}-OWN A/C TRF`;
    case 'loan_in':
      return style === 'sbi' ? `BY TRANSFER-NEFT*${e.bank}*${e.ref}*${who} LOAN DISB--` : `NEFT CR-${e.bank}-${who} LOAN DISB-${e.ref}`;
    case 'refund_in':
      return style === 'sbi' ? `BY TRANSFER-UPI/CR/${e.ref}/${who}/${e.bank}/${e.vpa}/REFUND--` : `UPI/CR/${e.ref}/${who}/${e.bank}/${e.vpa}/REFUND`;
    case 'reversal_in':
      return style === 'sbi' ? `REV-UPI/DR/${e.ref}/${who}/${e.bank}/${e.vpa}--` : `UPI/REV/${e.ref}/${who}/${e.bank}/${e.vpa}`;
    case 'interest_in':
      return style === 'sbi' ? 'CREDIT INTEREST--' : 'SB INT PAID';
    case 'atm_out':
      return style === 'sbi' ? 'ATM WDL-ATM CASH 4521 KOLAR MAIN RD--' : 'ATM-WDL KOLAR MAIN RD';
    case 'charges_out':
      return style === 'sbi' ? 'DEBIT-SMS CHARGES--' : 'SMS ALERT CHARGES';
    case 'emi_out':
      return style === 'sbi' ? `TO TRANSFER-NEFT*UJVN0000001*${e.ref}*${who} EMI--` : `NEFT DR-UJVN0000001-${who} EMI-${e.ref}`;
  }
}

const csvCell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
/** Rows of a CSV fixture, to change a cell the way someone editing it in a spreadsheet would. */
export const parseCsvRows = (buf: Buffer) => parseDelimited(buf.toString('utf8'));
export const toCsv = (rows: string[][]) => Buffer.from(csv(rows));

const csv = (rows: string[][], sep = ',') => rows.map((r) => r.map((c) => (sep === ',' ? csvCell(c) : c)).join(sep)).join('\r\n') + '\r\n';

/** SBI's "Excel" download: really tab-separated text. */
export function sbiXls(fx: Fixture): Buffer {
  const rows = [
    ['Account Name', ':', TAILOR.holder],
    ['Address', ':', '12 3RD CROSS GANDHI NAGAR KOLAR 563101'],
    ['Date', ':', dates.sbi(fx.to)],
    ['Account Number', ':', `_${TAILOR.account}`],
    ['Account Description', ':', 'REGULAR SB CHQ-INDIVIDUALS'],
    ['Branch', ':', 'KOLAR'],
    ['IFS Code', ':', 'SBIN0040123'],
    [`Balance as on ${dates.sbi(fx.from)}`, ':', money(fx.opening)],
    [],
    [`Account Statement from ${dates.sbi(fx.from)} to ${dates.sbi(fx.to)}`],
    [],
    ['Txn Date', 'Value Date', 'Description', 'Ref No./Cheque No.', 'Debit', 'Credit', 'Balance'],
    ...fx.events.map((e) => [dates.sbi(e.date), dates.sbi(e.date), narration(e, 'sbi'), e.ref, isIn(e) ? '' : money(e.amount), isIn(e) ? money(e.amount) : '', money(e.balance)]),
    [],
    ['**This is a computer generated statement and does not require a signature.'],
  ];
  return Buffer.from(csv(rows, '\t'));
}

export function canaraCsv(fx: Fixture): Buffer {
  const rows = [
    ['Canara Bank'],
    ['Account Holders Name', TAILOR.holder],
    ['Account Number', TAILOR.account],
    ['IFSC', 'CNRB0001234'],
    ['Statement From :', `${dates.dash(fx.from)} to ${dates.dash(fx.to)}`],
    ['Opening Balance', money(fx.opening)],
    [],
    ['Txn Date', 'Value Date', 'Cheque No.', 'Description', 'Branch Code', 'Debit', 'Credit', 'Balance'],
    ...fx.events.map((e) => [`${dates.dash(e.date)} 10:15:00`, dates.dash(e.date), '', narration(e, 'canara'), '1234', isIn(e) ? '' : money(e.amount), isIn(e) ? money(e.amount) : '', money(e.balance)]),
    [],
    ['Closing Balance', money(fx.events.at(-1)!.balance)],
  ];
  return Buffer.from(csv(rows));
}

/**
 * A statement from the made-up Demo Bank, for demos: no real bank's name, IFSC, bank code or UPI handle anywhere in it.
 * The same layout and money as canaraCsv, so it reads to the same income.
 */
export function demoBankCsv(fx: Fixture, holder = TAILOR.holder): Buffer {
  const neutral = (e: Event) => {
    let text = narration(e, 'canara');
    if (e.bank) text = text.split(`/${e.bank}/`).join('/').split(`-${e.bank}-`).join('-');
    if (e.vpa) text = text.split(e.vpa).join(`${e.vpa.split('@')[0]}@demoupi`);
    return text.replace(/UJJIVAN SFB/g, 'DEMO FINANCE').replace(/AMAZON SELLER SVCS/g, 'ONLINE STORE').replace(/amazon@/g, 'store@');
  };
  const rows = [
    ['Demo Bank'],
    ['Account Holders Name', holder],
    ['Account Number', TAILOR.account],
    ['IFSC', 'DEMO0001234'],
    ['Statement From :', `${dates.dash(fx.from)} to ${dates.dash(fx.to)}`],
    ['Opening Balance', money(fx.opening)],
    [],
    ['Txn Date', 'Value Date', 'Cheque No.', 'Description', 'Branch Code', 'Debit', 'Credit', 'Balance'],
    ...fx.events.map((e) => [`${dates.dash(e.date)} 10:15:00`, dates.dash(e.date), '', neutral(e), '1234', isIn(e) ? '' : money(e.amount), isIn(e) ? money(e.amount) : '', money(e.balance)]),
    [],
    ['Closing Balance', money(fx.events.at(-1)!.balance)],
  ];
  return Buffer.from(csv(rows));
}

export function karnatakaBankCsv(fx: Fixture): Buffer {
  const rows = [
    ['THE KARNATAKA BANK LTD'],
    ['Name :', TAILOR.holder],
    ['A/c No :', TAILOR.account],
    ['IFSC :', 'KARB0000123'],
    ['Period :', `${dates.slash(fx.from)} To ${dates.slash(fx.to)}`],
    [],
    ['Date', 'Particulars', 'Cheque No', 'Withdrawals', 'Deposits', 'Balance'],
    ...fx.events.map((e) => [dates.slash(e.date), narration(e, 'canara'), '', isIn(e) ? '' : money(e.amount), isIn(e) ? money(e.amount) : '', money(e.balance)]),
  ];
  return Buffer.from(csv(rows));
}

export function unionCsv(fx: Fixture): Buffer {
  const rows = [
    ['Union Bank of India'],
    ['Customer Name :', TAILOR.holder],
    ['Account No :', TAILOR.account],
    ['Statement Period :', `From ${dates.slash(fx.from)} To ${dates.slash(fx.to)}`],
    [],
    ['Tran Id', 'Tran Date', 'Remarks', 'Amount (Rs.)', 'Balance (Rs.)'],
    ...fx.events.map((e, i) => [`S${String(81234567 + i)}`, dates.slash(e.date), narration(e, 'canara'), `${money(e.amount)} (${isIn(e) ? 'Cr' : 'Dr'})`, `${money(e.balance)} (Cr)`]),
  ];
  return Buffer.from(csv(rows));
}

export function hdfcCsv(fx: Fixture): Buffer {
  const rows = [
    ['HDFC BANK Ltd.'],
    [TAILOR.holder],
    ['Account No :', TAILOR.account],
    ['Statement From :', `${dates.short(fx.from)} To : ${dates.short(fx.to)}`],
    [],
    ['Date', 'Narration', 'Chq./Ref.No.', 'Value Dt', 'Withdrawal Amt.', 'Deposit Amt.', 'Closing Balance'],
    ...fx.events.map((e) => [dates.short(e.date), narration(e, 'hdfc'), e.ref || '0000000000', dates.short(e.date), isIn(e) ? '' : money(e.amount), isIn(e) ? money(e.amount) : '', money(e.balance)]),
  ];
  return Buffer.from(csv(rows));
}

export function kotakCsv(fx: Fixture): Buffer {
  const rows = [
    ['Kotak Mahindra Bank'],
    ['Account Name', TAILOR.holder],
    ['Account No.', TAILOR.account],
    ['Period', `${dates.dash(fx.from)} to ${dates.dash(fx.to)}`],
    [],
    ['Sl. No.', 'Date', 'Description', 'Chq / Ref No.', 'Amount', 'Dr / Cr', 'Balance', 'Dr / Cr'],
    // Kotak lists the newest first.
    ...[...fx.events].reverse().map((e, i) => [String(i + 1), dates.dash(e.date), narration(e, 'canara'), e.ref, money(e.amount), isIn(e) ? 'CR' : 'DR', money(e.balance), 'CR']),
  ];
  return Buffer.from(csv(rows));
}

/** A PhonePe for Business statement of the shop's UPI payments. `extra` adds payments the bank never got. */
export function phonepeCsv(fx: Fixture, extra = 0): Buffer {
  const upi = fx.events.filter((e) => e.kind === 'upi_in' && e.party !== 'VINAY TRADERS');
  const rows = [
    ['PhonePe Business - Transaction Statement'],
    ['Merchant Name :', 'LAKSHMI TAILORS'],
    ['Settlement Account :', `XXXXXXX${TAILOR.last4}`],
    ['Statement Period :', `${fx.from} to ${fx.to}`],
    [],
    ['Date', 'Transaction ID', 'UTR', 'Payer Name', 'Payer VPA', 'Amount', 'Status'],
    ...upi.map((e, i) => [`${e.date} 11:${String(i % 60).padStart(2, '0')}:00`, `T${e.ref}X`, e.ref, e.party!, e.vpa!, money(e.amount), 'SUCCESS']),
    ...Array.from({ length: extra }, (_, i) => [`${fx.months[i % fx.months.length]}-14 12:00:00`, `TFAKE${i}`, String(990000000000 + i), 'WALK IN', `walkin${i}@ybl`, money(150000 + i * 1000), 'SUCCESS']),
    [`${fx.to} 18:00:00`, 'TFAILED1', '999999999999', 'RAMESH K', 'ramesh@ybl', '500.00', 'FAILED'],
  ];
  return Buffer.from(csv(rows));
}

// The SBI e-statement PDF, laid out like the net-banking download.

const width = (s: string, size: number) =>
  s.split('').reduce((w, c) => w + (/[0-9]/.test(c) ? 0.556 : c === ',' || c === '.' ? 0.278 : c === ' ' ? 0.278 : /[A-Z]/.test(c) ? 0.667 : 0.5), 0) * size;

export function sbiPdf(fx: Fixture, options: { signer?: TestSigner; producer?: string; events?: Event[] } = {}): Buffer {
  const size = 7;
  const events = options.events ?? fx.events;
  const cols = { date: 28, value: 78, desc: 128, ref: 318, debitR: 430, creditR: 495, balanceR: 567 };
  const right = (text: string, edge: number, yy: number, bold = false): PdfText => ({ x: edge - width(text, size), y: yy, text, size, bold });
  const headings = (yy: number): PdfText[] => [
    { x: cols.date, y: yy, text: 'Txn Date', size, bold: true },
    { x: cols.value, y: yy, text: 'Value Date', size, bold: true },
    { x: cols.desc, y: yy, text: 'Description', size, bold: true },
    { x: cols.ref, y: yy, text: 'Ref No./Cheque No.', size, bold: true },
    right('Debit', cols.debitR, yy, true),
    right('Credit', cols.creditR, yy, true),
    right('Balance', cols.balanceR, yy, true),
  ];
  const footer = (n: number): PdfText => ({ x: 28, y: 28, text: `Page ${n} - This is a computer generated statement and does not require a signature.`, size: 6 });

  const pages: PdfText[][] = [];
  let page: PdfText[] = [
    { x: 28, y: 812, text: 'STATE BANK OF INDIA', size: 12, bold: true },
    { x: 28, y: 790, text: `Account Name : ${TAILOR.holder}`, size: 8 },
    { x: 28, y: 778, text: 'Address : 12 3RD CROSS GANDHI NAGAR KOLAR 563101', size: 8 },
    { x: 28, y: 766, text: `Account Number : ${TAILOR.account}`, size: 8 },
    { x: 28, y: 754, text: 'Branch : KOLAR', size: 8 },
    { x: 28, y: 742, text: 'IFS Code : SBIN0040123', size: 8 },
    { x: 28, y: 730, text: `Balance as on ${dates.sbi(fx.from)} : ${money(fx.opening)}`, size: 8 },
    { x: 28, y: 712, text: `Account Statement from ${dates.sbi(fx.from)} to ${dates.sbi(fx.to)}`, size: 9, bold: true },
    ...headings(690),
  ];
  let yy = 674;
  for (const e of events) {
    if (yy < 60) {
      page.push(footer(pages.length + 1));
      pages.push(page);
      page = headings(810);
      yy = 794;
    }
    const text = narration(e, 'sbi');
    const lines = [text.slice(0, 34), text.slice(34)].filter(Boolean);
    page.push(
      { x: cols.date, y: yy, text: dates.sbi(e.date), size },
      { x: cols.value, y: yy, text: dates.sbi(e.date), size },
      ...lines.map((l, i) => ({ x: cols.desc, y: yy - i * 9, text: l, size })),
      ...(e.ref ? [{ x: cols.ref, y: yy, text: e.ref, size }] : []),
      isIn(e) ? right(money(e.amount), cols.creditR, yy) : right(money(e.amount), cols.debitR, yy),
      right(money(e.balance), cols.balanceR, yy),
    );
    yy -= lines.length > 1 ? 21 : 12;
  }
  page.push(footer(pages.length + 1));
  pages.push(page);
  return buildPdf(pages, { title: 'Account Statement', signer: options.signer, producer: options.producer });
}

/**
 * Canara Bank's e-passbook PDF: the description is cut every 25 characters and the date, amounts and balance sit on
 * its middle line, so part of each transaction's description is above its date.
 */
export function canaraPassbookPdf(fx: Fixture): Buffer {
  const size = 7;
  const mon = (s: string) => `${d(s)}-${MON[Number(m(s)) - 1]}-${y(s)}`;
  const right = (text: string, edge: number, yy: number): PdfText => ({ x: edge - width(text, size), y: yy, text, size });
  const headings = (yy: number): PdfText[] => [
    { x: 44, y: yy, text: 'Date', size },
    { x: 167, y: yy, text: 'Particulars', size },
    { x: 321, y: yy, text: 'Deposits', size },
    { x: 413, y: yy, text: 'Withdrawals', size },
    { x: 517, y: yy, text: 'Balance', size },
  ];
  const pages: PdfText[][] = [];
  let page: PdfText[] = [
    { x: 36, y: 800, text: `Statement for A/c XXXXXXX${TAILOR.last4} for the period ${mon(fx.from)} to ${mon(fx.to)}`, size: 9 },
    { x: 15, y: 770, text: 'Name', size },
    { x: 115, y: 770, text: TAILOR.holder, size },
    { x: 302, y: 770, text: 'IFSC Code', size },
    { x: 402, y: 770, text: 'CNRB0001234', size },
    ...headings(740),
    { x: 306, y: 716, text: 'Opening Balance', size },
    right(money(fx.opening), 570, 716),
  ];
  let yy = 690;
  for (const e of fx.events) {
    const text = narration(e, 'canara');
    const pieces = Array.from({ length: Math.ceil(text.length / 25) }, (_, i) => text.slice(i * 25, i * 25 + 25));
    const lines = [...pieces, ...(e.kind.startsWith('upi') ? [`Chq: ${e.ref}`] : [])];
    if (yy - lines.length * 12 < 60) {
      page.push({ x: 532, y: 30, text: `page ${pages.length + 1}`, size });
      pages.push(page);
      page = headings(800);
      yy = 776;
    }
    const middle = Math.floor((pieces.length - 1) / 2);
    page.push(
      ...lines.map((l, i) => ({ x: 107, y: yy - i * 12, text: l, size })),
      { x: 27, y: yy - middle * 12, text: dates.dash(e.date), size },
      right(money(e.amount), isIn(e) ? 384 : 482, yy - middle * 12),
      right(money(e.balance), 570, yy - middle * 12),
    );
    yy -= lines.length * 12 + 24;
  }
  page.push(
    { x: 36, y: yy - 20, text: 'DISCLAIMER: UNLESS THE CONSTITUENT BRINGS TO THE NOTICE OF THE BANK ANY DISCREPANCY', size },
    { x: 532, y: 30, text: `page ${pages.length + 1}`, size },
  );
  pages.push(page);
  return buildPdf(pages, { title: 'e-Passbook' });
}

/**
 * The statement anyone can download from the PhonePe app: payments made and received, each over four lines, newest
 * first, amounts in whole rupees where there are no paise. (The real one prints ₹ before amounts; the test PDF's
 * font has no ₹, so it is left out.)
 */
export function phonepeAppPdf(fx: Fixture): Buffer {
  const size = 8;
  const upi = fx.events.filter((e) => (e.kind === 'upi_in' && e.party !== 'VINAY TRADERS') || e.kind === 'upi_out').reverse();
  const app = (s: string) => `${MON[Number(m(s)) - 1]} ${d(s)}, ${y(s)}`;
  const period = (s: string) => `${d(s)} ${MON[Number(m(s)) - 1]}, ${y(s)}`;
  const headings = (yy: number): PdfText[] => [
    { x: 40, y: yy, text: 'Date', size },
    { x: 124, y: yy, text: 'Transaction Details', size },
    { x: 422, y: yy, text: 'Type', size },
    { x: 506, y: yy, text: 'Amount', size },
  ];
  const footer = (n: number): PdfText[] => [
    { x: 266, y: 92, text: `Page ${n}`, size },
    { x: 40, y: 75, text: 'This is a system generated statement. For any queries, contact us at https://support.phonepe.com/statement.', size: 6 },
  ];
  const pages: PdfText[][] = [];
  let page: PdfText[] = [
    { x: 100, y: 807, text: 'Transaction Statement for 9876500000', size: 10 },
    { x: 100, y: 789, text: `${period(fx.from)} - ${period(fx.to)}`, size },
    ...headings(748),
  ];
  let yy = 719;
  for (const e of upi) {
    if (yy < 130) {
      page.push(...footer(pages.length + 1));
      pages.push(page);
      page = headings(804);
      yy = 774;
    }
    const received = e.kind === 'upi_in';
    page.push(
      { x: 40, y: yy, text: app(e.date), size },
      { x: 125, y: yy, text: `${received ? 'Received from' : 'Paid to'} ${e.party}`, size },
      { x: received ? 423 : 424, y: yy, text: received ? 'CREDIT' : 'DEBIT', size },
      { x: 509, y: yy, text: money(e.amount).replace(/\.00$/, ''), size },
      { x: 40, y: yy - 17, text: '11:15 am', size },
      { x: 125, y: yy - 17, text: `Transaction ID T${e.ref}`, size },
      { x: 125, y: yy - 32, text: `UTR No. ${e.ref}`, size },
      { x: 125, y: yy - 50, text: received ? 'Credited to' : 'Paid by', size },
      { x: received ? 202 : 185, y: yy - 50, text: `XX${TAILOR.last4}`, size },
    );
    yy -= 90;
  }
  page.push(...footer(pages.length + 1));
  pages.push(page);
  return buildPdf(pages, { title: 'PhonePe Statement' });
}
