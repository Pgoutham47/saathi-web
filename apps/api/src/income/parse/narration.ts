import type { Channel, Direction, NonIncomeReason } from '../types.js';
import { sameName } from './values.js';

/**
 * What a statement line's description tells us: how the money moved, who the other party was, the UPI reference,
 * and whether money coming in is not earnings (own transfers, loans, refunds, reversals, interest, government benefits).
 */
export interface Narration {
  channel: Channel;
  /** The other party's name or UPI id, as written. */
  party: string | null;
  ref: string | null;
  nonIncome: NonIncomeReason | null;
}

const BANK_CODES = /^(SBIN|HDFC|ICIC|UTIB|CNRB|KARB|UBIN|KKBK|BARB|PUNB|YESB|IDIB|BKID|IOBA|FDRL|PYTM|AIRP|IBKL|INDB|CBIN|MAHB|UCBA|PSIB|KVBL|CIUB|TMBL|SIBL|DBSS|AUBL|ESFB|JSFB|FINO|IPOS|NSPB)\w*$/;
const NOISE = new Set([
  'UPI', 'CR', 'DR', 'UPIAR', 'UPIAB', 'P2A', 'P2M', 'PAYMENT', 'PAYMENT FR', 'PAYMENT FROM', 'PAY', 'SENT', 'RECEIVED', 'NA', 'BY TRANSFER', 'TO TRANSFER',
  'TRANSFER', 'NEFT', 'IMPS', 'RTGS', 'INB', 'MOB', 'MB', 'CREDIT', 'DEBIT', 'TRF', 'NO REMARKS', 'COLLECT', 'REMARKS', 'UPI PAYMENT', 'NEFT CR', 'NEFT DR',
]);

const REVERSAL = /\bREV(ERSAL|ERSED|D)?\b|\bRETURN(ED)?\b|\bRTN\b|CHARGEBACK|FAILED|\bRVSL\b/;
const REFUND = /REFUND|\bRFND\b|CASHBACK/;
const LOAN = /\bLOAN\b|\bDISB(URSE?MENT|URSAL|T)?\b|\bLN ?A\/?C\b|MICRO ?FIN|\bMFI\b|\bOD LIMIT\b|GOLD LOAN|\bKCC\b/;
const INTEREST = /\bINT(EREST)?\.?\s*(PD|PAID|CR|CREDIT|ON SB)\b|CREDIT INTEREST|\bSB INT\b|^INTEREST\b/;
const GOVT = /\bDBT\b|PM ?KISAN|SUBSIDY|SCHOLARSHIP|PENSION|GRUHA ?LAKSHMI|N?REGA\b|\bAPBS\b|\bLPG\b/;
const OWN = /\bSELF\b|\bOWN A\/?C\b|\bTO OWN\b|\bFROM OWN\b|\bSWEEP\b|\bFD (CLOSURE|PREMAT)/;
const CASH = /\bCASH ?DEP|\bBY CASH\b|\bCASH CR|\bCASH DEPOSIT\b|\bCDM\b/;

export function readNarration(text: string, direction: Direction, holderName: string | null): Narration {
  const up = text.toUpperCase();
  const channel = channelOf(up);
  const ref = /(?<!\d)(\d{12})(?!\d)/.exec(up)?.[1] ?? null;
  const party = partyOf(text, channel);

  let nonIncome: NonIncomeReason | null = null;
  if (direction === 'in') {
    if (REVERSAL.test(up)) nonIncome = 'reversal';
    else if (REFUND.test(up)) nonIncome = 'refund';
    else if (LOAN.test(up)) nonIncome = 'loan';
    else if (channel === 'interest' || INTEREST.test(up)) nonIncome = 'interest';
    else if (GOVT.test(up)) nonIncome = 'govt_benefit';
    else if (channel !== 'cash' && (OWN.test(up) || (party && holderName && !party.includes('@') && sameName(party, holderName)))) nonIncome = 'own_transfer';
  } else if (OWN.test(up) && channel !== 'cash') nonIncome = 'own_transfer';
  else if (party && holderName && !party.includes('@') && sameName(party, holderName)) nonIncome = 'own_transfer';

  return { channel, party, ref, nonIncome };
}

function channelOf(up: string): Channel {
  if (/\bUPI/.test(up)) return 'upi';
  if (/\bIMPS\b/.test(up)) return 'imps';
  if (/\bNEFT\b/.test(up)) return 'neft';
  if (/\bRTGS\b/.test(up)) return 'rtgs';
  if (CASH.test(up) || /\bATM\b.*\bWDL\b|\bCASH WDL\b|\bATM WD/.test(up)) return 'cash';
  if (/\bCHQ\b|\bCHEQUE\b|\bCLG\b|\bCLEARING\b/.test(up)) return 'cheque';
  if (/\bPOS\b|\bDEBIT CARD\b|\bECOM\b|\bVISA\b|\bRUPAY\b/.test(up)) return 'card';
  if (INTEREST.test(up)) return 'interest';
  if (/CHARGES?\b|\bCHGS\b|\bFEE\b|\bGST\b|\bSMS ALERT\b|\bAMC\b/.test(up)) return 'charges';
  return 'other';
}

/** The other party: a UPI id if there is one, otherwise the most name-like piece of the description. */
function partyOf(text: string, channel: Channel): string | null {
  if (channel === 'cash' || channel === 'charges' || channel === 'interest') return null;
  const vpa = /[a-z0-9._-]{2,64}@[a-z]{2,32}/i.exec(text)?.[0];
  const pieces = text
    .split(/[/*\-|:]+|\s{2,}/)
    .map((p) => p.trim())
    .filter((p) => /^[A-Za-z][A-Za-z .&']{2,}$/.test(p) && !NOISE.has(p.toUpperCase()) && !BANK_CODES.test(p.toUpperCase().replace(/\s/g, '')));
  const name = pieces.find((p) => !/^(BY|TO) /i.test(p)) ?? null;
  if (name && name.replace(/[^A-Za-z]/g, '').length >= 3) return name;
  return vpa ?? null;
}
