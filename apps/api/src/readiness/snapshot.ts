import type { FileIncome } from '../application-file/income.js';
import { DOCUMENT_REQUIREMENTS_LEFT_OUT, type ScoreSource } from './inputs.js';

/** The part of an approved file (application_approvals.snapshot.data) that the score and the reports read. */
export interface SnapshotData {
  facts: Record<string, unknown>;
  loans: { amount: number; rateBasisPoints: number; ratePeriod: 'month' | 'year'; lenderType?: string }[];
  income: FileIncome | null;
  documents: { requirement: string; id: string; kind: string }[];
  choice: { path: 'scheme' | 'bank_loan'; schemeId: string | null } | null;
}

/** Reads the approved file's data defensively (older or seeded snapshots may lack parts). */
export function snapshotData(snapshot: unknown): SnapshotData {
  const data = ((snapshot as { data?: Record<string, unknown> } | null)?.data ?? {}) as Record<string, unknown>;
  return {
    facts: (data.facts as Record<string, unknown>) ?? {},
    loans: Array.isArray(data.loans) ? (data.loans as SnapshotData['loans']) : [],
    income: (data.income as FileIncome | null) ?? null,
    documents: Array.isArray(data.documents) ? (data.documents as SnapshotData['documents']) : [],
    choice: (data.choice as SnapshotData['choice']) ?? null,
  };
}

/**
 * The score's source for a sent file. A file can only be sent with every needed document, so "documents ready" counts the
 * accepted documents (caste, rural and education certificates left out) as both needed and done.
 */
export function sourceFromSnapshot(data: SnapshotData, repayments: { onTime: number; late: number }): ScoreSource {
  const counted = new Set(data.documents.filter((d) => !DOCUMENT_REQUIREMENTS_LEFT_OUT.includes(d.requirement)).map((d) => d.requirement)).size;
  return { facts: data.facts, loans: data.loans, income: data.income, documents: { needed: counted, done: counted }, repayments };
}
