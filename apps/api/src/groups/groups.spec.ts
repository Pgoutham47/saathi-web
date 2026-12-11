import { requirementsFor } from '../documents/checklist.js';
import { buildFile } from '../application-file/file-builder.js';
import type { Facts } from '../profile/facts.js';
import { CATALOG } from '../schemes/catalog/index.js';
import { interviewProgress } from '../interview/questions.js';
import { buildResults } from '../interview/results.js';
import { groupFacts, groupReadiness, monthsSince } from './group-facts.js';
import { groupFileSection, type GroupFileInfo } from './group-file.js';

const live = CATALOG.map((data, i) => ({ versionId: `v${i}`, version: 1, data }));
const today = new Date('2026-12-07T10:00:00Z');

const shg = { kind: 'shg' as const, district: 'kolar', area: 'rural' as const, formedOn: '2025-03-01', womenOnly: true };
const records = { internalLoans: 40_000, meetingsPerMonth: 2, booksUpdated: true };

/** A rural women's SHG in Kolar that has finished the interview. */
const groupAnswers: Facts = {
  ...groupFacts(shg, records, 12, today),
  business_stage: 'running',
  activity_sector: 'manufacturing',
  activity: 'Papad and pickle making',
  traditional_trade: 'none',
  business_age_years: 1,
  loan_amount: 300_000,
  loan_purpose: 'machines',
  loan_default: false,
  govt_scheme_loan_5y: 'none',
  govt_employee_family: false,
  existing_loans: true,
  heard_of_schemes: 'no',
  last_loan_attempt: 'never',
};

describe('group facts from the set-up', () => {
  it('fills what the group schemes read, and marks the applicant as a group', () => {
    expect(groupFacts(shg, records, 12, today)).toEqual({
      applicant_type: 'group',
      group_kind: 'shg',
      group_members: 12,
      shg_member: true,
      gender: 'female',
      district: 'kolar',
      area: 'rural',
      group_months_active: 21,
      group_meets_regularly: true,
      group_books_updated: true,
      group_internal_lending: true,
    });
  });

  it('a mixed group enterprise gets no gender and is not an SHG', () => {
    const facts = groupFacts({ ...shg, kind: 'enterprise', womenOnly: false }, null, 5, today);
    expect(facts.gender).toBeUndefined();
    expect(facts.shg_member).toBeUndefined();
    expect(facts.group_kind).toBe('enterprise');
  });

  it('counts whole months since the group started', () => {
    expect(monthsSince('2026-06-07', today)).toBe(6);
    expect(monthsSince('2026-06-08', today)).toBe(5);
    expect(monthsSince('2027-01-01', today)).toBeNull();
    expect(monthsSince(null, today)).toBeNull();
  });

  it('readiness: what a bank looks for before lending to an SHG', () => {
    expect(groupReadiness(21, { ...records, repayingOnTime: true })).toEqual({ activeSixMonths: true, meetsRegularly: true, booksUpdated: true, lendsToMembers: true, repayingOnTime: true });
    expect(groupReadiness(4, null)).toEqual({ activeSixMonths: false, meetsRegularly: null, booksUpdated: null, lendsToMembers: null, repayingOnTime: null });
  });
});

describe('the interview for a group', () => {
  it('does not ask a group the questions about one person', () => {
    const asked: string[] = [];
    let facts: Facts = groupFacts(shg, records, 12, today);
    for (let next = interviewProgress(facts, CATALOG).next; next; next = interviewProgress(facts, CATALOG).next) {
      asked.push(next.key);
      facts = { ...facts, [next.key]: groupAnswers[next.key] ?? 'x' };
    }
    expect(asked).not.toContain('age');
    expect(asked).not.toContain('gender');
    expect(asked).not.toContain('social_category');
    expect(asked).not.toContain('is_minority');
    expect(asked).not.toContain('district');
    expect(asked).toContain('loan_amount');
  });

  it('still asks a person the questions about them', () => {
    const { next } = interviewProgress({ loan_purpose: 'stock', funding_deadline: '2027-01-01', loan_amount: 10000, business_stage: 'running', activity_sector: 'trading', activity: 'shop', business_age_years: 3, district: 'kolar', area: 'urban' }, CATALOG);
    expect(next?.key).toBe('gender');
  });
});

describe('scheme results for a rural women\'s SHG', () => {
  const shown = Object.fromEntries(buildResults(live, groupAnswers, [], '2026-12-07').schemes.map((s) => [s.schemeId, s]));

  it('the group schemes match the group', () => {
    expect(shown['shg-bank-linkage'].status).toBe('eligible');
    expect(shown['stree-shakti'].status).toBe('eligible');
  });

  it('schemes that need one person\'s age or caste are not shown, and no person-only question is asked', () => {
    expect(Object.values(shown).filter((s) => s.status !== 'not_eligible').map((s) => s.schemeId)).toEqual(['shg-bank-linkage', 'mudra', 'stree-shakti', 'karnataka-industrial-policy']);
    expect(shown['prerana-sc']).toBeUndefined();
    expect(shown['udyogini']).toBeUndefined();
    const questions = Object.values(shown).flatMap((s) => s.questions.map((q) => q.key));
    for (const key of ['age', 'gender', 'social_category', 'is_minority']) expect(questions).not.toContain(key);
  });

  it('an SC women\'s SHG can say so, and Prerana is then considered', () => {
    const withCategory = Object.fromEntries(buildResults(live, { ...groupAnswers, social_category: 'sc' }, [], '2026-12-07').schemes.map((s) => [s.schemeId, s]));
    expect(withCategory['prerana-sc']).toBeDefined();
    expect(withCategory['prerana-sc'].status).not.toBe('not_eligible');
  });
});

describe('the group checklist and file', () => {
  it('asks for the group\'s resolution and books, not one person\'s ID', () => {
    const reqs = requirementsFor({ path: 'scheme', schemeId: 'shg-bank-linkage' }, groupAnswers, [{ en: 'Passbook', kn: 'ಪಾಸ್‌ಬುಕ್', hi: 'पासबुक' }]);
    expect(reqs.map((r) => [r.id, r.required])).toEqual([
      ['group_resolution', true],
      ['members_kyc', false],
      ['bank_records', true],
      ['scheme_documents', false],
    ]);
    // A person's checklist is unchanged.
    expect(requirementsFor({ path: 'scheme', schemeId: 'mudra' }, { loan_purpose: 'stock', loan_amount: 40_000 }).map((r) => r.id)).toEqual(['identity', 'address', 'photo', 'quotation']);
  });

  const info: GroupFileInfo = {
    groupId: 'g1',
    name: 'Lakshmi SHG',
    kind: 'shg',
    formedOn: '2025-03-01',
    womenOnly: true,
    federation: 'Kolar Mahila Okkoota',
    members: [
      { id: 'm1', name: 'Kavya', role: 'leader', consented: true },
      { id: 'm2', name: 'Shanta', role: 'treasurer', consented: false },
    ],
    records: { savings: 120_000, internalLoans: 40_000, meetingsPerMonth: 2, meetingsLast6Months: 12, booksUpdated: true, repayingOnTime: true },
  };

  it('the file shows the group, its members (no phones) and records, right after who is applying', () => {
    const base = {
      applicationId: 'a1',
      applicant: { name: 'Lakshmi SHG', phone: null },
      choice: { path: 'scheme' as const, schemeId: 'shg-bank-linkage' },
      facts: groupAnswers,
      loans: [],
      checklist: [],
      udyam: null,
      income: null,
    };
    const file = buildFile({ ...base, group: info });
    expect(file.sections.map((s) => s.id).slice(0, 2)).toEqual(['applicant', 'group']);
    const members = file.sections[1].fields.find((f) => f.label.en === 'Members')!;
    expect(members.value.en).toBe('Kavya (Leader), Shanta (Treasurer)');
    expect(file.data).toMatchObject({ group: { groupId: 'g1', members: [{ id: 'm1', role: 'leader', consented: true }, { id: 'm2', role: 'treasurer', consented: false }] } });
    // A change in the members changes what the applicant approves.
    const changed = buildFile({ ...base, group: { ...info, members: [info.members[0], { ...info.members[1], consented: true }] } });
    expect(changed.digest).not.toBe(file.digest);
    // A person's file has no group section and the same digest as before Phase 6.
    expect(buildFile(base).sections.some((s) => s.id === 'group')).toBe(false);
    expect(buildFile(base).digest).toBe(buildFile({ ...base, group: null }).digest);
  });

  it('marks a group active under 6 months', () => {
    const young = groupFileSection({ ...info, formedOn: '2026-10-01' }, today);
    expect(young.section.fields.find((f) => f.label.en === 'Months active')).toMatchObject({ value: { en: '2' }, note: 'missing' });
  });
});
