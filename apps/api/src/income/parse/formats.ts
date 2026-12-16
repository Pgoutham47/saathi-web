/**
 * The statement formats Saathi can read. Each bank or UPI app lays its statement out its own way: these say which
 * column headings it uses and where the account holder, account number and period are written.
 * Column names are compared after lower-casing and removing everything but letters and digits.
 *
 * Banks first: the ones most used by small businesses in Karnataka (to be confirmed in the field).
 * To add a bank: add a format here and a test statement in test/support/income-fixtures.ts.
 */

export type Column = 'date' | 'narration' | 'ref' | 'debit' | 'credit' | 'amount' | 'side' | 'balance' | 'party' | 'vpa' | 'status' | 'time';

export interface Format {
  id: string;
  institution: string;
  source: 'bank' | 'upi_app';
  /** Text that shows the file came from this bank or app (name, IFSC prefix). */
  marks: RegExp;
  /** Column → the headings it can have. Columns listed in `required` must all be found. */
  columns: Partial<Record<Column, string[]>>;
  required: Column[];
  meta: { holder?: RegExp; account?: RegExp; period?: RegExp; from?: RegExp; to?: RegExp; opening?: RegExp; closing?: RegExp };
  /**
   * How a PDF statement writes one transaction over several lines, when its description wraps. Without this, only lines
   * just below the dated line are kept. "middle": the date sits halfway down the description (Canara's e-passbook);
   * "block": the date is on the first line and everything up to the next date belongs to it (PhonePe's app statement).
   * `join` is put between the description's lines: "" where the bank cuts it at a fixed width, " " where each line is a field.
   */
  pdfRows?: { group: 'middle' | 'block'; join: '' | ' ' };
}

const DATE = String.raw`(\d{1,2}[\s\-/.]+(?:[A-Za-z]{3,9}|\d{1,2})[\s\-/.,]+\d{2,4}|\d{4}-\d{2}-\d{2})`;
const AMOUNT = String.raw`(-?[\d,]+\.\d{2}(?:\s*\(?(?:Cr|Dr)\)?)?)`;

const BANKS: Format[] = [
  {
    id: 'sbi',
    institution: 'State Bank of India',
    source: 'bank',
    marks: /state bank of india|\bSBIN0\d{6}/i,
    columns: {
      date: ['txndate', 'transactiondate'],
      narration: ['description', 'narration'],
      ref: ['refnochequeno', 'refnocheque', 'chequeno'],
      debit: ['debit', 'withdrawal'],
      credit: ['credit', 'deposit'],
      balance: ['balance'],
    },
    required: ['date', 'narration', 'debit', 'credit', 'balance'],
    meta: {
      holder: /Account Name\s*:\s*(.+?)(?=\s{2,}|,,|\s+[A-Z][A-Za-z. /]{1,25}\s*:|$)/im,
      account: /Account Number\s*:\s*_?([\dX*]+)/i,
      period: new RegExp(String.raw`Statement\s+from\s+${DATE}\s+to\s+${DATE}`, 'i'),
      opening: new RegExp(String.raw`Balance as on\s+${DATE}\s*:\s*${AMOUNT}`, 'i'),
    },
  },
  {
    id: 'canara',
    institution: 'Canara Bank',
    source: 'bank',
    marks: /canara bank|\bCNRB0\d{6}/i,
    columns: {
      date: ['txndate', 'date'],
      narration: ['description', 'narration', 'particulars'],
      ref: ['chequeno', 'chqno'],
      debit: ['debit', 'withdrawals'],
      credit: ['credit', 'deposits'],
      balance: ['balance'],
    },
    required: ['date', 'narration', 'debit', 'credit', 'balance'],
    meta: {
      // The CSV download says "Account Holders Name", the e-passbook PDF just "Name".
      holder: /(?:Account Holders? Name|^Name)\s*:?\s*(.+?)(?=\s{2,}|,,|\s+[A-Z][A-Za-z. /]{1,25}\s*:|$)/im,
      account: /(?:Account Number\s*:?\s*,?|\bA\/c)\s*([\dX*]+)/i,
      period: new RegExp(String.raw`(?:Statement From|for the period)\s*:?\s*,?\s*${DATE}\s+to\s+${DATE}`, 'i'),
      opening: new RegExp(String.raw`Opening Balance\s*:?\s*,?\s*${AMOUNT}`, 'i'),
      closing: new RegExp(String.raw`Closing Balance\s*:?\s*,?\s*${AMOUNT}`, 'i'),
    },
    pdfRows: { group: 'middle', join: '' },
  },
  {
    id: 'karnataka-bank',
    institution: 'Karnataka Bank',
    source: 'bank',
    marks: /karnataka bank|\bKARB0\d{6}/i,
    columns: {
      date: ['date', 'trandate'],
      narration: ['particulars', 'description'],
      ref: ['chequeno', 'chqno'],
      debit: ['withdrawals', 'withdrawal', 'debit'],
      credit: ['deposits', 'deposit', 'credit'],
      balance: ['balance'],
    },
    required: ['date', 'narration', 'debit', 'credit', 'balance'],
    meta: {
      holder: /\bName\s*:\s*(.+?)(?=\s{2,}|,,|\s+[A-Z][A-Za-z. /]{1,25}\s*:|$)/im,
      account: /A\/c No\.?\s*:\s*,?\s*([\dX*]+)/i,
      period: new RegExp(String.raw`Period\s*:\s*,?\s*${DATE}\s+To\s+${DATE}`, 'i'),
    },
  },
  {
    id: 'union',
    institution: 'Union Bank of India',
    source: 'bank',
    marks: /union bank of india|\bUBIN0\d{6}/i,
    columns: {
      ref: ['tranid', 'transactionid'],
      date: ['trandate', 'date'],
      narration: ['remarks', 'description'],
      amount: ['amountrs', 'amount'],
      balance: ['balancers', 'balance'],
    },
    required: ['date', 'narration', 'amount', 'balance'],
    meta: {
      holder: /Customer Name\s*:\s*,?\s*(.+?)(?=\s{2,}|,,|\s+[A-Z][A-Za-z. /]{1,25}\s*:|$)/im,
      account: /Account No\.?\s*:\s*,?\s*([\dX*]+)/i,
      period: new RegExp(String.raw`Statement Period\s*:\s*,?\s*From\s+${DATE}\s+To\s+${DATE}`, 'i'),
    },
  },
  {
    id: 'hdfc',
    institution: 'HDFC Bank',
    source: 'bank',
    marks: /hdfc bank|\bHDFC0\d{6}/i,
    columns: {
      date: ['date'],
      narration: ['narration'],
      ref: ['chqrefno'],
      debit: ['withdrawalamt'],
      credit: ['depositamt'],
      balance: ['closingbalance'],
    },
    required: ['date', 'narration', 'debit', 'credit', 'balance'],
    meta: {
      holder: /^\s*(?:MR|MRS|MS|M\/S)\.?\s+(.+?)(?=\s{2,}|,,|\s+[A-Z][A-Za-z. /]{1,25}\s*:|$)/im,
      account: /Account No\s*:\s*,?\s*([\dX*]+)/i,
      period: new RegExp(String.raw`From\s*:\s*,?\s*${DATE}\s+To\s*:?\s*,?\s*${DATE}`, 'i'),
    },
  },
  {
    id: 'kotak',
    institution: 'Kotak Mahindra Bank',
    source: 'bank',
    marks: /kotak/i,
    columns: {
      date: ['date', 'transactiondate'],
      narration: ['description', 'narration'],
      ref: ['chqrefno'],
      amount: ['amount'],
      side: ['drcr'],
      balance: ['balance'],
    },
    required: ['date', 'narration', 'amount', 'side', 'balance'],
    meta: {
      holder: /Account Name\s*:?\s*,?\s*(.+?)(?=\s{2,}|,,|\s+[A-Z][A-Za-z. /]{1,25}\s*:|$)/im,
      account: /Account No\.?\s*:?\s*,?\s*([\dX*]+)/i,
      period: new RegExp(String.raw`Period\s*:?\s*,?\s*${DATE}\s+(?:to|-)\s+${DATE}`, 'i'),
    },
  },

  // UPI apps: business statements of payments received.
  {
    id: 'phonepe',
    institution: 'PhonePe',
    source: 'upi_app',
    marks: /phonepe/i,
    columns: { date: ['date', 'transactiondate'], ref: ['utr', 'utrno'], party: ['payername', 'customername'], vpa: ['payervpa'], amount: ['amount', 'amountinr'], status: ['status'] },
    required: ['date', 'amount', 'status'],
    meta: {
      holder: /Merchant Name\s*:\s*,?\s*(.+?)(?=\s{2,}|,,|\s+[A-Z][A-Za-z. /]{1,25}\s*:|$)/im,
      account: /Settlement Account\s*:\s*,?\s*([\dX*]+)/i,
      period: new RegExp(String.raw`Statement Period\s*:\s*,?\s*${DATE}\s+to\s+${DATE}`, 'i'),
    },
  },
  {
    // The statement anyone can download from the PhonePe app: money paid and received, one transaction over four lines.
    id: 'phonepe-app',
    institution: 'PhonePe',
    source: 'upi_app',
    marks: /phonepe/i,
    columns: { date: ['date'], narration: ['transactiondetails'], side: ['type'], amount: ['amount'] },
    required: ['date', 'narration', 'side', 'amount'],
    meta: { period: new RegExp(String.raw`^${DATE}\s+-\s+${DATE}\s*$`, 'im') },
    pdfRows: { group: 'block', join: ' ' },
  },
  {
    id: 'gpay',
    institution: 'Google Pay for Business',
    source: 'upi_app',
    marks: /google pay|\bgpay\b/i,
    columns: { date: ['date'], time: ['time'], party: ['payer', 'payername'], vpa: ['upiid'], amount: ['amount'], ref: ['upitransactionid', 'utr'], status: ['status'] },
    required: ['date', 'amount', 'status'],
    meta: { holder: /Business Name\s*:\s*,?\s*(.+?)(?=\s{2,}|,,|\s+[A-Z][A-Za-z. /]{1,25}\s*:|$)/im, account: /Bank Account\s*:\s*,?\s*([\dX*]+)/i },
  },
  {
    id: 'paytm',
    institution: 'Paytm for Business',
    source: 'upi_app',
    marks: /paytm/i,
    columns: { date: ['date'], time: ['time'], party: ['customername'], vpa: ['customervpa'], amount: ['amount'], ref: ['utrno', 'utrnumber'], status: ['status'] },
    required: ['date', 'amount', 'status'],
    meta: { holder: /Merchant Name\s*:\s*,?\s*(.+?)(?=\s{2,}|,,|\s+[A-Z][A-Za-z. /]{1,25}\s*:|$)/im, account: /Bank Account\s*:\s*,?\s*([\dX*]+)/i },
  },
];

/**
 * A made-up bank, for demos and tests: its statements hold no real bank's name. Laid out like a common bank CSV.
 * Never read in production, where a "Demo Bank" statement is not real income proof.
 */
export const DEMO_BANK: Format = {
  id: 'demo',
  institution: 'Demo Bank',
  source: 'bank',
  marks: /\bdemo bank\b|\bDEMO0\d{6}/i,
  columns: {
    date: ['txndate', 'date'],
    narration: ['description', 'narration', 'particulars'],
    ref: ['chequeno', 'chqno'],
    debit: ['debit', 'withdrawals'],
    credit: ['credit', 'deposits'],
    balance: ['balance'],
  },
  required: ['date', 'narration', 'debit', 'credit', 'balance'],
  meta: {
    holder: /Account Holders? Name\s*:?\s*(.+?)(?=\s{2,}|,,|\s+[A-Z][A-Za-z. /]{1,25}\s*:|$)/im,
    account: /Account Number\s*:?\s*,?\s*([\dX*]+)/i,
    period: new RegExp(String.raw`Statement From\s*:?\s*,?\s*${DATE}\s+to\s+${DATE}`, 'i'),
    opening: new RegExp(String.raw`Opening Balance\s*:?\s*,?\s*${AMOUNT}`, 'i'),
    closing: new RegExp(String.raw`Closing Balance\s*:?\s*,?\s*${AMOUNT}`, 'i'),
  },
};

/** The formats read here: the real banks and apps, plus the demo bank outside production. */
export const FORMATS: Format[] = process.env.NODE_ENV === 'production' ? BANKS : [...BANKS, DEMO_BANK];

/** Banks we recognise but can't read yet: the applicant is told which one, so we know what to add next. */
export const NOT_YET: { institution: string; marks: RegExp }[] = [
  { institution: 'Bank of Baroda', marks: /bank of baroda|\bBARB0/i },
  { institution: 'Indian Bank', marks: /\bindian bank\b|\bIDIB0/i },
  { institution: 'Punjab National Bank', marks: /punjab national bank|\bPUNB0/i },
  { institution: 'ICICI Bank', marks: /icici bank|\bICIC0/i },
  { institution: 'Axis Bank', marks: /axis bank|\bUTIB0/i },
  { institution: 'Bank of India', marks: /\bbank of india\b|\bBKID0/i },
  { institution: 'Indian Overseas Bank', marks: /indian overseas bank|\bIOBA0/i },
  { institution: 'Karnataka Gramin Bank', marks: /karnataka gramin|\bPKGB0/i },
  { institution: 'Karnataka Vikas Grameena Bank', marks: /vikas grameena|\bKVGB0/i },
  { institution: 'IDBI Bank', marks: /\bidbi\b|\bIBKL0/i },
  { institution: 'Federal Bank', marks: /federal bank|\bFDRL0/i },
];

export const SUPPORTED = FORMATS.map((f) => ({ id: f.id, institution: f.institution, source: f.source }));

export const normalizeHeading = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
