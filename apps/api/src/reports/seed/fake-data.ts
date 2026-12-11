import type { FileIncome } from '../../application-file/income.js';
import { yearlyCost } from '../../interview/loan-cost.js';
import { inputsFrom } from '../../readiness/inputs.js';
import { scoreReadiness, type ReadinessScore } from '../../readiness/score.js';

/**
 * Clearly fake applications for the reports, the fairness report and the proxy check: a realistic spread across
 * districts, village and town, gender, social category and minority status, people and groups, with and without a helper,
 * at every step from the interview to repayment. Deterministic: the same seed gives the same people.
 *
 * Every name starts with FAKE_PREFIX so the data can be found and removed. Never loaded by default: see
 * src/scripts/seed-fake-files.ts for the guards.
 */

export const FAKE_PREFIX = 'FAKE-SEED';

export const FAKE_DISTRICTS = [
  { value: 'kolar', weight: 14 },
  { value: 'mysuru', weight: 14 },
  { value: 'belagavi', weight: 13 },
  { value: 'kalaburagi', weight: 12 },
  { value: 'bengaluru_urban', weight: 12 },
  { value: 'dharwad', weight: 10 },
  { value: 'ballari', weight: 9 },
  { value: 'udupi', weight: 8 },
  { value: 'chamarajanagar', weight: 4 },
  { value: 'kodagu', weight: 4 },
];

export interface FakeLoan {
  lenderType: 'moneylender' | 'shg' | 'bank' | 'mfi' | 'family_friends';
  amount: number;
  rateBasisPoints: number;
  ratePeriod: 'month' | 'year';
}

export interface FakeFile {
  receivedAt: Date;
  /** Rounds of questions: days each round took. */
  rounds: number[];
  decidedAt: Date | null;
  status: 'received' | 'waiting_on_applicant' | 'reply_received' | 'approved' | 'rejected' | 'loan_given';
  rejectionReason: 'income_too_low' | 'existing_loans' | 'documents' | 'other' | null;
  loanGivenOn: string | null;
  repaymentConsent: boolean;
  repayments: { months: 3 | 6 | 12; outcome: 'on_time' | 'late'; recordedAt: Date }[];
}

export interface FakeApplicant {
  key: string;
  name: string;
  kind: 'person' | 'group';
  helper: boolean;
  language: 'kn' | 'hi' | 'en';
  facts: Record<string, string | number | boolean>;
  loans: FakeLoan[];
  income: FileIncome | null;
  createdAt: Date;
  stage: 'interview' | 'results' | 'chosen';
  /** The applicant approved the file. */
  approved: boolean;
  approvedAt: Date | null;
  file: FakeFile | null;
  choice: { path: 'scheme' | 'bank_loan'; schemeId?: string } | null;
  /** The score of the approved file (for tests); null before approval. */
  score: ReadinessScore | null;
  documents: { requirement: string; kind: string }[];
}

/** Small fast deterministic random numbers (mulberry32). */
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DAY = 24 * 60 * 60 * 1000;
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
const isoDate = (d: Date) => d.toISOString().slice(0, 10);

export interface FakeOptions {
  count: number;
  seed: number;
  /** Applications are started over `months` months ending at `until`. */
  until: Date;
  months: number;
  /**
   * For testing the proxy check only: lets one score input follow a protected attribute (business age by gender), which
   * the check must catch. Never used by the seed script.
   */
  leak?: 'business_age_by_gender';
}

export function generateFakeApplicants(opts: FakeOptions): FakeApplicant[] {
  const r = random(opts.seed);
  const pick = <T>(items: { value: T; weight: number }[]) => {
    const total = items.reduce((s, i) => s + i.weight, 0);
    let x = r() * total;
    for (const i of items) if ((x -= i.weight) < 0) return i.value;
    return items[items.length - 1].value;
  };
  const between = (lo: number, hi: number) => lo + r() * (hi - lo);
  const int = (lo: number, hi: number) => Math.floor(between(lo, hi + 1));
  const chance = (p: number) => r() < p;
  const start = addDays(opts.until, -30 * opts.months);
  const span = opts.until.getTime() - start.getTime();

  const out: FakeApplicant[] = [];
  for (let n = 1; n <= opts.count; n++) {
    const kind = chance(0.1) ? 'group' : 'person';
    const district = pick(FAKE_DISTRICTS);
    const area = district === 'bengaluru_urban' ? (chance(0.9) ? 'urban' : 'rural') : chance(0.65) ? 'rural' : 'urban';
    const gender = kind === 'group' ? 'female' : pick([{ value: 'female', weight: 55 }, { value: 'male', weight: 43 }, { value: 'transgender', weight: 2 }]);
    const facts: FakeApplicant['facts'] = { district, area, gender };
    if (kind === 'person') {
      facts.social_category = pick([{ value: 'general', weight: 28 }, { value: 'obc', weight: 42 }, { value: 'sc', weight: 20 }, { value: 'st', weight: 10 }]);
      facts.is_minority = chance(0.14);
      facts.age = int(21, 60);
    } else {
      facts.applicant_type = 'group';
      facts.shg_member = true;
    }
    const sector = pick([{ value: 'services', weight: 30 }, { value: 'trading', weight: 25 }, { value: 'manufacturing', weight: 20 }, { value: 'street_vending', weight: 15 }, { value: 'agri_allied', weight: 10 }]);
    facts.activity_sector = sector;
    const running = chance(0.82);
    facts.business_stage = running ? 'running' : 'new';
    if (running) {
      let years = Math.min(25, Math.floor(-Math.log(1 - r()) * 4));
      if (opts.leak === 'business_age_by_gender') years = gender === 'female' ? int(0, 1) : int(5, 15);
      facts.business_age_years = years;
    }
    facts.loan_amount = Math.round(between(20_000, chance(0.8) ? 200_000 : 800_000) / 1000) * 1000;
    facts.loan_purpose = running ? pick([{ value: 'machines', weight: 35 }, { value: 'stock', weight: 40 }, { value: 'expand', weight: 20 }, { value: 'repay_costly_loan', weight: 5 }]) : 'start';
    facts.existing_loans = true;

    // Current loans. Who lends follows gender (SHG loans mostly to women): the score never reads who lent it.
    const loans: FakeLoan[] = [];
    for (let k = int(0, 2); k > 0; k--) {
      const lenderType = pick<FakeLoan['lenderType']>([
        { value: 'moneylender', weight: 30 },
        { value: 'shg', weight: gender === 'female' ? 35 : 3 },
        { value: 'bank', weight: 15 },
        { value: 'mfi', weight: 15 },
        { value: 'family_friends', weight: 10 },
      ]);
      const monthly = lenderType === 'moneylender' || lenderType === 'mfi';
      const rate = lenderType === 'moneylender' ? int(200, 500) : lenderType === 'mfi' ? int(180, 220) : lenderType === 'shg' ? int(1200, 2400) : lenderType === 'bank' ? int(900, 1400) : 0;
      loans.push({ lenderType, amount: Math.round(between(5_000, 80_000) / 1000) * 1000, rateBasisPoints: rate, ratePeriod: monthly ? 'month' : 'year' });
    }

    // Income proof: most add a statement; banks sign more statements in towns (a small, realistic difference).
    let income: FileIncome | null = null;
    if (chance(0.88)) {
      const trust = pick<NonNullable<FileIncome['trust']>>([
        { value: 'high', weight: area === 'urban' ? 38 : 32 },
        { value: 'medium', weight: 36 },
        { value: 'low', weight: 22 },
        { value: 'not_usable', weight: 3 },
      ]);
      const monthlyIncome = Math.round(Math.exp(between(Math.log(9_000), Math.log(70_000))) / 100) * 100;
      const weakest = Math.round((monthlyIncome * between(0.35, 1)) / 100) * 100;
      const share = trust === 'high' ? 0.2 : trust === 'medium' ? 0.15 : 0.1;
      const loanCost = Math.round(loans.reduce((s, l) => s + yearlyCost(l), 0) / 12);
      const safeInstalment = trust === 'not_usable' ? null : Math.max(0, Math.floor((weakest * share - loanCost) / 100) * 100);
      const rm = 0.12 / 12;
      income =
        trust === 'not_usable'
          ? { status: 'ready', trust, monthlyIncome: null, weakestMonth: null, safeInstalment: null, safeLoanAmount: null }
          : {
              status: 'ready',
              trust,
              monthlyIncome,
              weakestMonth: { month: '2026-01', income: weakest },
              safeInstalment,
              safeLoanAmount: Math.floor((safeInstalment! * (1 - (1 + rm) ** -36)) / rm / 1000) * 1000,
            };
    }

    // How far they got.
    const createdAt = new Date(start.getTime() + r() * span);
    const step = pick([
      { value: 'interview', weight: 12 },
      { value: 'results', weight: 10 },
      { value: 'documents', weight: 16 },
      { value: 'review', weight: 5 },
      { value: 'sent', weight: 57 },
    ]);
    const stage = step === 'interview' ? 'interview' : step === 'results' ? 'results' : 'chosen';
    const choice = stage === 'chosen' ? (chance(0.6) ? { path: 'scheme' as const, schemeId: 'mudra' } : { path: 'bank_loan' as const }) : null;
    const approved = step === 'review' || step === 'sent';
    const approvedAt = approved ? addDays(createdAt, between(2, 15)) : null;
    const documents = [
      { requirement: 'identity', kind: 'aadhaar' },
      { requirement: 'address', kind: 'voter_id' },
      { requirement: 'photo', kind: 'photo' },
      ...(facts.social_category === 'sc' || facts.social_category === 'st' ? [{ requirement: 'caste', kind: 'caste_certificate' }] : []),
    ];
    const score = approved
      ? scoreReadiness(
          inputsFrom({
            facts,
            loans,
            income,
            documents: { needed: 3, done: 3 },
            repayments: { onTime: 0, late: 0 },
          }),
        )
      : null;

    let file: FakeFile | null = null;
    if (step === 'sent' && approvedAt && score && approvedAt < opts.until) {
      const receivedAt = addDays(approvedAt, between(0, 2));
      const rounds = Array.from({ length: pick([{ value: 0, weight: 40 }, { value: 1, weight: 35 }, { value: 2, weight: 18 }, { value: 3, weight: 7 }]) }, () => Math.round(between(1, 9) * 10) / 10);
      const daysToDecision = rounds.reduce((a, b) => a + b, 0) + between(3, 20);
      const decidedAt = addDays(receivedAt, daysToDecision);
      const decided = decidedAt < opts.until && chance(0.92);
      let status: FakeFile['status'] = rounds.length ? 'reply_received' : 'received';
      let rejectionReason: FakeFile['rejectionReason'] = null;
      let loanGivenOn: string | null = null;
      const repayments: FakeFile['repayments'] = [];
      let repaymentConsent = false;
      if (decided) {
        // Officers approve readier files more often (the score is never shown as a decision; this is just realistic data).
        if (chance(0.25 + 0.6 * (score.score / 100))) {
          status = 'approved';
          const givenOn = addDays(decidedAt, between(2, 10));
          if (givenOn < opts.until && chance(0.9)) {
            status = 'loan_given';
            loanGivenOn = isoDate(givenOn);
            repaymentConsent = chance(0.85);
            if (repaymentConsent) {
              const pOnTime = 0.55 + 0.4 * (score.score / 100);
              let late = false;
              for (const months of [3, 6, 12] as const) {
                const due = addDays(givenOn, months * 30 + 3);
                if (due >= opts.until) break;
                late = late || !chance(pOnTime + (months > 3 ? 0.05 : 0));
                repayments.push({ months, outcome: late ? 'late' : 'on_time', recordedAt: due });
              }
            }
          }
        } else {
          status = 'rejected';
          rejectionReason = pick([{ value: 'income_too_low', weight: 40 }, { value: 'existing_loans', weight: 25 }, { value: 'documents', weight: 15 }, { value: 'other', weight: 20 }]);
        }
      }
      file = { receivedAt, rounds, decidedAt: decided ? decidedAt : null, status, rejectionReason, loanGivenOn, repaymentConsent, repayments };
    }

    out.push({
      key: String(n).padStart(4, '0'),
      name: `${FAKE_PREFIX} ${kind === 'group' ? 'Test Group' : 'Test Applicant'} ${String(n).padStart(4, '0')}`,
      kind,
      helper: chance(kind === 'group' ? 0.3 : 0.18),
      language: pick([{ value: 'kn' as const, weight: 60 }, { value: 'hi' as const, weight: 15 }, { value: 'en' as const, weight: 25 }]),
      facts,
      loans,
      income,
      createdAt,
      stage,
      approved: !!approvedAt && approvedAt < opts.until,
      approvedAt: approvedAt && approvedAt < opts.until ? approvedAt : null,
      file,
      choice,
      score,
      documents,
    });
  }
  return out;
}
