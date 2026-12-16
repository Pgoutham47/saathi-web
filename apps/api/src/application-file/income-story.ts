import type { Language } from '../db/schema.js';
import type { Cited, IncomeStory, Said, Strength, TeamQuestion } from '../team/types.js';

/**
 * The income detective's story as it goes into the application file: what the owner approves and the bank reads.
 * English for the bank, the owner's own language for them. Proof is in short English lines (masked parties only).
 */
export interface FileIncomeStory {
  language: Language;
  summary: Said;
  points: { claim: Said; strength: Strength; proof: string[] }[];
  concerns: { text: Said; proof: string[] }[];
  /** The owner's own explanations, given to the detective's questions. */
  answers: { question: Said; answer: string }[];
  writtenAt: string;
}

function proofLine(c: Cited | undefined): string | null {
  if (!c) return null;
  if (c.kind === 'summary') return "Saathi's income summary";
  if (c.kind === 'photo') return `Photo: ${c.photoKind.replace('_', ' ')}`;
  if (c.kind === 'answer') return "The owner's answer";
  const parts = [c.date, `₹${c.amount.toLocaleString('en-IN')} ${c.direction === 'in' ? 'received' : 'paid'}`, c.party, c.counted ? null : 'not counted as income'];
  return parts.filter(Boolean).join(' · ');
}

/** A finished report, turned into the file's form. Unanswered questions stay out: only the owner's answers go to the bank. */
export function fileIncomeStory(report: IncomeStory, questions: TeamQuestion[], writtenAt: Date): FileIncomeStory {
  const proof = (ids: string[]) => ids.map((id) => proofLine(report.cited[id])).filter((l): l is string => !!l);
  return {
    language: report.language ?? 'en',
    summary: report.summary,
    points: report.points.map((p) => ({ claim: p.claim, strength: p.strength, proof: proof(p.evidence) })),
    concerns: report.concerns.map((c) => ({ text: c.text, proof: proof(c.evidence) })),
    answers: questions.filter((q) => q.answer !== null).map((q) => ({ question: q.question, answer: q.answer! })),
    writtenAt: writtenAt.toISOString(),
  };
}
