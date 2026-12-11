import { checklistState, missingRequired, requirementsFor } from './checklist.js';

const TAILOR = { loan_amount: 50_000, loan_purpose: 'machines', area: 'rural', social_category: 'general' } as const;
const ids = (r: { id: string }[]) => r.map((x) => x.id);

describe('Document checklist', () => {
  it('MUDRA for the Kolar tailor: identity, address, photo, quotation; no bank statement at ₹50,000', () => {
    expect(ids(requirementsFor({ path: 'scheme', schemeId: 'mudra' }, TAILOR))).toEqual(['identity', 'address', 'photo', 'quotation']);
  });

  it('MUDRA above ₹50,000 adds the bank statement (income step)', () => {
    const r = requirementsFor({ path: 'scheme', schemeId: 'mudra' }, { ...TAILOR, loan_amount: 200_000 });
    expect(r.find((x) => x.id === 'bank_records')?.step).toBe('income');
  });

  it('PMEGP asks for Aadhaar, photo, project report, and the rural certificate in a village', () => {
    expect(ids(requirementsFor({ path: 'scheme', schemeId: 'pmegp' }, TAILOR))).toEqual(['aadhaar', 'photo', 'project_report', 'rural', 'education']);
  });

  it('a scheme without its own list gets the common documents and its official list as a note', () => {
    const r = requirementsFor({ path: 'scheme', schemeId: 'new-scheme' }, TAILOR, [{ en: 'Land papers', kn: 'ಜಮೀನು ಪತ್ರ', hi: 'ज़मीन के काग़ज़' }]);
    expect(ids(r)).toEqual(['identity', 'address', 'photo', 'other']);
    expect(r[3].hint?.kn).toBe('ಜಮೀನು ಪತ್ರ');
  });

  it('one Aadhaar ticks identity and address; a rejected try shows until a good one comes', () => {
    const r = requirementsFor({ path: 'scheme', schemeId: 'mudra' }, TAILOR);
    const at = (s: number) => new Date(2026, 11, 7, 10, 0, s);
    const docs = [
      { id: 'a', kind: 'aadhaar' as const, status: 'accepted' as const, createdAt: at(1) },
      { id: 'q', kind: 'quotation' as const, status: 'rejected' as const, createdAt: at(2) },
    ];
    const state = checklistState(r, docs);
    expect(state.map((s) => s.status)).toEqual(['done', 'done', 'missing', 'rejected']);
    expect(state[3].lastRejected?.id).toBe('q');
    expect(missingRequired(state)).toEqual(['photo', 'quotation']);
  });
});
