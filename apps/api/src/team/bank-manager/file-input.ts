import type { FileSection } from '../../application-file/file-builder.js';
import type { Language } from '../../db/schema.js';
import type { CitedField } from './types.js';

/** One line of the file as the manager reads it: a ref it can cite (loan.1), and the English label and value. */
export interface FileLine {
  ref: string;
  label: string;
  value: string;
  /** missing: shown in red · masked: an Aadhaar number with only its last 4 digits · checked: a document Saathi checked. */
  note: string | null;
}

/**
 * The application file as the owner would approve it, in English, with a ref for every section and field. It goes to
 * Claude (Anthropic, USA), so it carries only what a review needs: names, the mobile, the Udyam number and protected facts
 * (gender, category, religion, education, family income) are replaced by "given, hidden". Saathi's rules decide scheme fit.
 */
export interface FilePack {
  language: Language;
  /** Required documents still missing (requirement ids). While any are missing, the file can't be approved. */
  missing: string[];
  sections: { id: string; title: string; fields: FileLine[] }[];
}

/** Shown in place of a person's name: the manager doesn't need anyone's name, so names don't go to the AI. */
export const NAME_HIDDEN = 'Given (name hidden)';

/** Shown in place of a value that was given but doesn't need to leave India for a review. */
export const VALUE_HIDDEN = 'Given (hidden)';

/** Protected facts in "You and your business": the rules use them for scheme fit; a review of the file's strength doesn't. */
const PROTECTED = new Set(['Gender', 'Category', 'Religious minority', 'Education', 'Family income in a year']);

/** The English value, with what the review doesn't need taken out: people's names, the mobile, the Udyam number, protected facts. */
function minimised(section: string, label: string, value: string, note: string | undefined): string {
  if (note === 'missing') return value;
  if (section === 'applicant' && label === 'Name') return NAME_HIDDEN;
  if (section === 'applicant' && label === 'Mobile') return VALUE_HIDDEN;
  if (section === 'udyam' && label === 'Udyam number' && /\d/.test(value)) return 'Registered (number hidden)';
  if (section === 'business' && PROTECTED.has(label)) return VALUE_HIDDEN;
  if (section !== 'group') return value;
  const items = value.split(', ').filter(Boolean);
  // "Asha (Leader), Meena (Member)" → "Member 1 (Leader), Member 2 (Member)"
  if (label === 'Members') return items.map((item, i) => `Member ${i + 1}${/ \([^()]*\)$/.exec(item)?.[0] ?? ''}`).join(', ');
  // "Asha ••••••1234, …" → how many
  if (label === 'Phones they said yes from') return `${items.length} phone${items.length === 1 ? '' : 's'} given (names hidden)`;
  return value;
}

export function buildFilePack(sections: FileSection[], missing: string[], language: Language): FilePack {
  return {
    language,
    missing: [...missing],
    sections: sections.map((s) => ({
      id: s.id,
      title: s.title.en,
      fields: s.fields.map((f, i) => ({ ref: `${s.id}.${i + 1}`, label: f.label.en, value: minimised(s.id, f.label.en, f.value.en, f.note), note: f.note ?? null })),
    })),
  };
}

/** The refs a review may cite: each section ("loan") and each field ("loan.1"). */
export function knownRefs(pack: FilePack): Set<string> {
  return new Set(pack.sections.flatMap((s) => [s.id, ...s.fields.map((f) => f.ref)]));
}

/** What each cited ref is, in all three languages, for the screen. Refs the file doesn't have are left out. */
export function describeRefs(sections: FileSection[], refs: string[]): Record<string, CitedField> {
  const out: Record<string, CitedField> = {};
  for (const ref of new Set(refs)) {
    const [id, n] = ref.split('.');
    const section = sections.find((s) => s.id === id);
    if (!section) continue;
    if (n === undefined) out[ref] = { section: section.title, field: null };
    else {
      const field = /^\d+$/.test(n) ? section.fields[Number(n) - 1] : undefined;
      if (field) out[ref] = { section: section.title, field: field.label };
    }
  }
  return out;
}
