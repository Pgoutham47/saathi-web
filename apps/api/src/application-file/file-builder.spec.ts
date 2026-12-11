import { checklistState, requirementsFor } from '../documents/checklist.js';
import type { DocumentRow } from '../documents/documents.repository.js';
import { mudra } from '../schemes/catalog/mudra.js';
import { buildFile, digestOf, readAloud, type FileInputs } from './file-builder.js';

const FACTS = { business_stage: 'running', activity_sector: 'services', activity: 'Tailoring', district: 'kolar', loan_amount: 50_000, loan_purpose: 'machines', heard_of_schemes: 'from a friend' } as const;
const at = new Date('2026-12-07T10:00:00Z');
const doc = (id: string, kind: DocumentRow['kind'], extra: Partial<DocumentRow> = {}): DocumentRow => ({
  id, applicationId: 'app', userId: 'u', kind, status: 'accepted', reason: null, reasonValues: null, storageKey: 'k', mimeType: 'image/png', size: 1, sha256: id, aadhaarLast4: null, nameCheck: 'matched', readBy: 'claude', createdAt: at, ...extra,
});

function inputs(docs: DocumentRow[], extra: Partial<FileInputs> = {}): FileInputs {
  const choice = { path: 'scheme' as const, schemeId: 'mudra' };
  return {
    applicationId: 'app',
    applicant: { name: 'Lakshmi Ramesh', phone: '9876543210' },
    choice,
    scheme: { versionId: 'v1', data: mudra },
    facts: FACTS,
    loans: [{ id: 'l1', userId: 'u', lenderType: 'moneylender', amount: 40_000, rateBasisPoints: 300, ratePeriod: 'month', createdAt: at }],
    checklist: checklistState(requirementsFor(choice, FACTS), docs),
    udyam: null,
    income: null,
    ...extra,
  };
}

const ALL = [doc('a', 'aadhaar', { aadhaarLast4: '1234' }), doc('p', 'photo'), doc('q', 'quotation')];

describe('The application file', () => {
  it('puts everything in one place, Aadhaar as the last 4 digits', () => {
    const file = buildFile(inputs(ALL));
    expect(file.sections.map((s) => s.id)).toEqual(['applicant', 'path', 'loan', 'business', 'udyam', 'loans', 'income', 'documents']);
    expect(file.missing).toEqual([]);
    const text = JSON.stringify(file);
    expect(text).toContain('XXXX XXXX 1234');
    expect(text).toContain('ಪಿಎಂ ಮುದ್ರಾ ಸಾಲ');
    expect(text).toContain('CGFMU');
    expect(text).toContain('••••••3210');
    expect(text).not.toContain('9876543210');
    // Field-research answers are not for the lender.
    expect(text).not.toContain('from a friend');
  });

  it('shows "income proof not added yet" until the income step has a summary', () => {
    const without = buildFile(inputs(ALL));
    expect(without.sections.find((s) => s.id === 'income')!.fields[0].value.en).toBe('Income proof not added yet');
    const income = { status: 'ready' as const, trust: 'high' as const, monthlyIncome: 18_000, weakestMonth: { month: '2026-08', income: 14_500 }, safeInstalment: 4_000, safeLoanAmount: 60_000 };
    const withIncome = buildFile(inputs(ALL, { income }));
    const fields = withIncome.sections.find((s) => s.id === 'income')!.fields;
    expect(fields.map((f) => f.value.en)).toEqual(['₹18,000', '₹14,500 (2026-08)', '₹4,000', '₹60,000', 'High']);
    expect(fields.at(-1)!.value.kn).toBe('ಹೆಚ್ಚು');
    // The income is part of the file the applicant says yes to.
    expect(withIncome.digest).not.toBe(without.digest);
    const photos = buildFile(inputs(ALL, { income: { ...income, status: 'photos_only', trust: 'low', monthlyIncome: null, weakestMonth: null, safeInstalment: null, safeLoanAmount: null } }));
    expect(photos.sections.find((s) => s.id === 'income')!.fields.map((f) => f.value.en)).toEqual(['Photos only, no statement yet', 'Low']);
  });

  it('lists what is still missing', () => {
    expect(buildFile(inputs(ALL.slice(0, 2))).missing).toEqual(['quotation']);
  });

  it('gets a new digest when anything changes', () => {
    const base = buildFile(inputs(ALL)).digest;
    expect(buildFile(inputs(ALL)).digest).toBe(base);
    expect(buildFile(inputs([...ALL, doc('x', 'pan')])).digest).not.toBe(base);
    expect(buildFile(inputs(ALL, { udyam: { status: 'registered', number: 'UDYAM-KR-03-0012345' } })).digest).not.toBe(base);
    expect(buildFile(inputs(ALL, { facts: { ...FACTS, loan_amount: 60_000 } })).digest).not.toBe(base);
    expect(digestOf({ a: 1, b: 2 })).toBe(digestOf({ b: 2, a: 1 }));
  });

  it('reads aloud in Kannada', () => {
    const lines = readAloud(buildFile(inputs(ALL)).sections, 'kn');
    expect(lines[0]).toMatch(/^ನಿಮ್ಮ ಬಗ್ಗೆ\. ಹೆಸರು: Lakshmi Ramesh\./);
    expect(lines.join(' ')).toContain('ಮುದ್ರಾ');
  });
});
