import { checklistState, requirementsFor } from '../documents/checklist.js';
import type { DocumentRow } from '../documents/documents.repository.js';
import { mudra } from '../schemes/catalog/mudra.js';
import type { IncomeStory, TeamQuestion } from '../team/types.js';
import { buildFile, digestOf, readAloud, type FileInputs } from './file-builder.js';
import { fileIncomeStory } from './income-story.js';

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

  it('a required bank statement counts as missing until the income proof is added, so the file cannot be approved', () => {
    const facts = { ...FACTS, loan_amount: 100_000 };
    const choice = { path: 'scheme' as const, schemeId: 'mudra' };
    const checklist = checklistState(requirementsFor(choice, facts), ALL);
    expect(buildFile(inputs(ALL, { facts, checklist })).missing).toEqual(['bank_records']);
    const income = { status: 'ready' as const, trust: 'high' as const, monthlyIncome: 18_000, weakestMonth: null, safeInstalment: 4_000, safeLoanAmount: 60_000 };
    expect(buildFile(inputs(ALL, { facts, checklist, income })).missing).toEqual([]);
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

describe('The income detective’s story in the file', () => {
  const report: IncomeStory = {
    agent: 'income_detective',
    language: 'kn',
    summary: { en: 'A tailor paid by many customers.', local: 'ಅನೇಕ ಗ್ರಾಹಕರು ಹಣ ಕೊಡುವ ದರ್ಜಿ.' },
    points: [{ claim: { en: 'Paid every month', local: 'ಪ್ರತಿ ತಿಂಗಳು ಹಣ' }, evidence: ['summary', 't4', 'p1'], strength: 'strong' }],
    concerns: [{ text: { en: 'A ₹25,000 loan came in', local: '₹25,000 ಸಾಲ ಬಂದಿದೆ' }, evidence: ['t9'] }],
    cited: {
      summary: { kind: 'summary' },
      t4: { kind: 'txn', date: '2026-08-10', amount: 4800, direction: 'in', party: 'G… H…', account: 'Canara Bank ••6789', counted: true },
      t9: { kind: 'txn', date: '2026-08-03', amount: 25000, direction: 'in', party: 'U… S…', account: 'Canara Bank ••6789', counted: false },
      p1: { kind: 'photo', photoKind: 'shg_book', documentId: 'd2' },
    },
  };
  const questions: TeamQuestion[] = [
    { id: 'a1', question: { en: 'Who lent you ₹25,000?', local: '₹25,000 ಯಾರು ಕೊಟ್ಟರು?' }, about: ['t9'], answer: 'Our SHG', answeredAt: '2026-12-16T00:00:00Z' },
    { id: 'a2', question: { en: 'Who sends ₹4,800?', local: '…' }, about: ['t4'], answer: null, answeredAt: null },
  ];
  const story = fileIncomeStory(report, questions, at);

  it('turns cited evidence into short proof lines and keeps only answered questions', () => {
    expect(story.points[0].proof).toEqual(["Saathi's income summary", '2026-08-10 · ₹4,800 received · G… H…', 'Photo: shg book']);
    expect(story.concerns[0].proof).toEqual(['2026-08-03 · ₹25,000 received · U… S… · not counted as income']);
    expect(story.answers).toEqual([{ question: questions[0].question, answer: 'Our SHG' }]);
    expect(story.writtenAt).toBe(at.toISOString());
  });

  it('comes right after the income figures: English for the bank, Kannada for her', () => {
    const file = buildFile(inputs(ALL, { story }));
    expect(file.sections.map((s) => s.id)).toEqual(['applicant', 'path', 'loan', 'business', 'udyam', 'loans', 'income', 'income_story', 'documents']);
    const section = file.sections.find((s) => s.id === 'income_story')!;
    expect(section.fields[0].value).toEqual({ en: 'A tailor paid by many customers.', kn: 'ಅನೇಕ ಗ್ರಾಹಕರು ಹಣ ಕೊಡುವ ದರ್ಜಿ.', hi: 'A tailor paid by many customers.' });
    expect(section.fields[1]).toMatchObject({ label: { en: 'Strong proof' }, value: { en: 'Paid every month', kn: 'ಪ್ರತಿ ತಿಂಗಳು ಹಣ' } });
    expect(section.fields[2]).toMatchObject({ label: { en: 'A bank may ask' }, value: { en: 'A ₹25,000 loan came in' } });
    expect(section.fields[3]).toMatchObject({ label: { en: 'Who lent you ₹25,000?' }, value: { en: "Owner's answer: Our SHG" } });
    expect(section.fields.at(-1)!.value.en).toContain('It may be wrong');
    expect(JSON.stringify(file)).not.toContain('Who sends ₹4,800?');
    // What she approves, and what the bank's system reads, includes it: a new story needs a new yes.
    expect(file.data.incomeStory).toEqual(story);
    expect(file.digest).not.toBe(buildFile(inputs(ALL)).digest);
    expect(readAloud(file.sections, 'kn').join(' ')).toContain('ಪ್ರತಿ ತಿಂಗಳು ಹಣ');
  });

  it('is left out until there is a finished story', () => {
    const file = buildFile(inputs(ALL, { story: null }));
    expect(file.sections.some((s) => s.id === 'income_story')).toBe(false);
    expect(file.data).not.toHaveProperty('incomeStory');
    expect(file.digest).toBe(buildFile(inputs(ALL)).digest);
  });
});
