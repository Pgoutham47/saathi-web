import { DOCUMENT_KINDS, type DocumentKind } from '../../db/schema.js';
import type { FileType } from '../file-check.js';

/** What a reader found on a document. Lives only in memory: the service keeps the last 4 Aadhaar digits and drops the rest. */
export interface ReadResult {
  /** Could the words on it be read? */
  readable: boolean;
  /** What kind of document it looks like, or 'unknown'. */
  kind: DocumentKind | 'unknown';
  /** The holder's name, in English letters, if the document has one. */
  name?: string;
  /** For an Aadhaar card: the 12 digits as printed (or a masked card's last 4, with Xs). */
  aadhaarNumber?: string;
}

/** Reads a document photo or PDF. `none` means no reader is set up: only the file checks run. */
export interface DocumentReader {
  readonly mode: 'claude' | 'none';
  read(file: Buffer, type: FileType, expected: DocumentKind): Promise<ReadResult | null>;
}

export const DOCUMENT_READER = Symbol('DOCUMENT_READER');

export const READABLE_KINDS = DOCUMENT_KINDS;

/** No automatic reading: the bank checks the document by eye. */
export class NoReader implements DocumentReader {
  readonly mode = 'none' as const;
  read() {
    return Promise.resolve(null);
  }
}
