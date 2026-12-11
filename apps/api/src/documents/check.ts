import type { DocumentKind } from '../db/schema.js';
import { aadhaarLast4 } from './aadhaar.js';
import { checkFile, type FileType } from './file-check.js';
import { KIND_LABELS, NAMED_KINDS } from './kinds.js';
import { namesMatch } from './name-match.js';
import type { ReadResult } from './reader/reader.js';
import type { RejectionReason } from './reasons.js';

/**
 * Which kinds count as which: a photo of a voter ID uploaded as "identity" is fine,
 * but an electricity bill uploaded as an Aadhaar card is not.
 */
const SAME_KIND: Partial<Record<DocumentKind, DocumentKind[]>> = {
  // An e-Aadhaar or Aadhaar letter is still Aadhaar; a ration card or bill counts as address proof.
  address_proof: ['address_proof'],
  other: Object.keys(KIND_LABELS) as DocumentKind[],
};

export type CheckOutcome =
  | { accepted: true; type: FileType; aadhaarLast4: string | null; nameCheck: 'matched' | 'not_checked' }
  | { accepted: false; type: FileType | null; reason: RejectionReason; values?: Record<string, string> };

/**
 * Decides whether one uploaded document can be used. Fixed rules: the file must be a readable picture or PDF;
 * when a reader is set up, it must be the kind the applicant said, carry their name, and an Aadhaar card a valid number.
 * Returns the last 4 digits of an Aadhaar number, never the whole number.
 */
export function checkDocument(file: Buffer, expected: DocumentKind, read: ReadResult | null | 'failed', applicantName: string): CheckOutcome {
  const fileCheck = checkFile(file);
  if (fileCheck.problem) return { accepted: false, type: fileCheck.type, reason: fileCheck.problem };
  const type = fileCheck.type;
  // An Aadhaar copy is a photo whose first 8 digits the person covered on the phone; a PDF can't be covered there.
  if (expected === 'aadhaar' && type === 'application/pdf') return { accepted: false, type, reason: 'aadhaar_photo_only' };
  // With a reader set up, a document it could not check is not accepted unchecked: the person tries again.
  if (read === 'failed') return { accepted: false, type, reason: 'check_failed' };
  if (!read) return { accepted: true, type, aadhaarLast4: null, nameCheck: 'not_checked' };

  if (!read.readable) return { accepted: false, type, reason: 'unreadable' };
  const allowed = SAME_KIND[expected] ?? [expected];
  if (read.kind !== 'unknown' && !allowed.includes(read.kind)) {
    return { accepted: false, type, reason: 'wrong_type', values: { found: read.kind, expected } };
  }
  if (read.kind === 'unknown' && expected !== 'other') {
    return { accepted: false, type, reason: 'wrong_type', values: { found: 'other', expected } };
  }

  let last4: string | null = null;
  if (expected === 'aadhaar') {
    const raw = (read.aadhaarNumber ?? '').replace(/[\s-]/g, '');
    // The whole number showing means the cover was missed: the photo is not kept, and the person covers it again.
    if (aadhaarLast4(raw)) return { accepted: false, type, reason: 'aadhaar_not_masked' };
    // Covered (or a masked Aadhaar from myAadhaar): only the last 4 digits can be read.
    last4 = /^[xX*•]{0,8}\d{4}$/.test(raw) ? raw.slice(-4) : null;
    if (!last4) return { accepted: false, type, reason: 'aadhaar_unclear' };
  }

  if (NAMED_KINDS.has(expected)) {
    if (!read.name) return { accepted: false, type, reason: 'unreadable' };
    if (!namesMatch(read.name, applicantName)) return { accepted: false, type, reason: 'name_mismatch', values: { found: read.name } };
    return { accepted: true, type, aadhaarLast4: last4, nameCheck: 'matched' };
  }
  return { accepted: true, type, aadhaarLast4: last4, nameCheck: 'not_checked' };
}
