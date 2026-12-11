/**
 * What Saathi reads from a bank or UPI app statement. Money is in paise (whole numbers), so sums are exact.
 * Other people's names are never kept here: a payer is a short hash (to count them) and masked initials (to show them).
 */

export type Direction = 'in' | 'out';
export type Channel = 'upi' | 'neft' | 'imps' | 'rtgs' | 'cash' | 'cheque' | 'card' | 'interest' | 'charges' | 'other';

/** Money that comes in but is not earnings from the business. */
export type NonIncomeReason = 'own_transfer' | 'loan' | 'refund' | 'reversal' | 'interest' | 'govt_benefit';

export interface Txn {
  /** YYYY-MM-DD */
  date: string;
  direction: Direction;
  /** Paise. */
  amount: number;
  /** Balance after this row, in paise, when the statement shows it. */
  balance: number | null;
  channel: Channel;
  /** Hash of the other party's name or UPI id, to count different payers and spot money going round. */
  partyKey: string | null;
  /** The other party masked, e.g. "R… K…". */
  partyLabel: string | null;
  /** UPI reference (RRN/UTR), when there is one. */
  ref: string | null;
  nonIncome: NonIncomeReason | null;
}

export interface ParsedStatement {
  source: 'bank' | 'upi_app';
  /** e.g. "sbi-csv", "canara-pdf", "phonepe-csv". */
  format: string;
  /** e.g. "State Bank of India". */
  institution: string;
  holderName: string | null;
  accountLast4: string | null;
  /** The period the statement says it covers (YYYY-MM-DD). */
  from: string | null;
  to: string | null;
  openingBalance: number | null;
  closingBalance: number | null;
  txns: Txn[];
}

export interface SignatureInfo {
  /**
   * valid: the bank's signature checks out and covers the whole file.
   * invalid: there is a signature but the file was changed after signing (or the signature is broken).
   * none: the PDF is not signed. not_pdf: a CSV or Excel file, which can't carry a signature.
   */
  state: 'valid' | 'invalid' | 'none' | 'not_pdf';
  signer?: string;
  signedAt?: string;
  /** Why an invalid signature failed. */
  problem?: 'digest_mismatch' | 'bad_signature' | 'changed_after_signing' | 'unreadable';
  /** Who issued the signer's certificate, and whether it leads to a certificate we trust (INCOME_TRUSTED_CERTS). */
  issuer?: string;
  chain?: 'trusted' | 'untrusted' | 'unchecked';
  /** The PDF was saved again by an editing tool (seen in its info). */
  editedWith?: string;
}
