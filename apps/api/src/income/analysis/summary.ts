import { daysBetween, monthOf } from '../parse/values.js';
import type { NonIncomeReason, ParsedStatement, SignatureInfo, Txn } from '../types.js';
import { fullMonths, signerIsBank, statementChecks, upiCrossCheck, type Check } from './checks.js';
import { reason, type Reason } from './reasons.js';

/**
 * The income summary a lender can rely on: monthly income, the weakest month, money going out, a trust level with
 * plain reasons, and the instalment and loan size the weakest month can carry.
 * Fixed rules, no model: the same statements always give the same summary.
 */

export type TrustLevel = 'high' | 'medium' | 'low' | 'not_usable';
const LEVELS: TrustLevel[] = ['not_usable', 'low', 'medium', 'high'];

/** Published assumptions for the safe amounts. */
export const SAFE = {
  /** Share of the weakest month's money received that can go to an instalment, by trust level. */
  instalmentShare: { high: 0.2, medium: 0.15, low: 0.1 } as Record<Exclude<TrustLevel, 'not_usable'>, number>,
  /** Example loan terms used to turn the instalment into a loan size (the lender sets the real ones). */
  ratePercent: 12,
  months: 36,
  /** Money that comes in and goes back to the same person within this many days is "going round". */
  roundTripDays: 7,
  roundTripMinRupees: 1000,
  /** A month above this many times the usual month is a sudden jump. */
  jumpFactor: 1.5,
};

export interface SummaryDoc {
  id: string;
  kind: 'bank_statement' | 'upi_statement' | 'photo';
  status: string;
  parsed: ParsedStatement | null;
  signature: SignatureInfo | null;
  passbookLast4: string | null;
  createdAt: Date;
}

export interface MonthFigure {
  month: string;
  /** Rupees. */
  income: number;
  out: number;
  steady: boolean;
}

export interface IncomeSummary {
  /** none: nothing to work from yet · photos_only: supporting proof but no statement · ready */
  status: 'none' | 'photos_only' | 'ready';
  trust: TrustLevel | null;
  source: 'bank_statement' | 'upi_statement' | null;
  /** Rupees a month, from the steady months. */
  monthlyIncome: number | null;
  weakestMonth: { month: string; income: number } | null;
  moneyOut: number | null;
  months: MonthFigure[];
  payers: number;
  removed: { reason: NonIncomeReason | 'round_trip'; count: number; amount: number }[];
  safeInstalment: number | null;
  safeLoanAmount: number | null;
  monthlyExpenses: number | null;
  assumptions: { instalmentSharePercent: number | null; ratePercent: number; months: number; existingLoanMonthlyCost: number };
  reasons: Reason[];
  /** Checks per document, keyed by document id. */
  checks: Record<string, Check[]>;
}

const rupees = (paise: number) => Math.round(paise / 100);

export function summarize(docs: SummaryDoc[], ctx: { applicantName: string | null; existingLoanMonthlyCost: number; monthlyExpenses?: number | null }): IncomeSummary {
  const read = docs.filter((d) => d.status === 'read' && d.parsed);
  const banks = read.filter((d) => d.kind === 'bank_statement' && d.parsed!.source === 'bank');
  const upis = read.filter((d) => d.parsed!.source === 'upi_app');
  const photos = docs.filter((d) => d.kind === 'photo');

  const checks: Record<string, Check[]> = {};
  for (const d of read) checks[d.id] = statementChecks({ parsed: d.parsed!, signature: d.signature, passbookLast4: d.passbookLast4, uploadedAt: d.createdAt }, ctx.applicantName);

  const empty: IncomeSummary = {
    status: photos.length ? 'photos_only' : 'none',
    trust: photos.length ? 'low' : null,
    source: null,
    monthlyIncome: null,
    weakestMonth: null,
    moneyOut: null,
    months: [],
    payers: 0,
    removed: [],
    safeInstalment: null,
    safeLoanAmount: null,
    monthlyExpenses: ctx.monthlyExpenses ?? null,
    assumptions: { instalmentSharePercent: null, ratePercent: SAFE.ratePercent, months: SAFE.months, existingLoanMonthlyCost: ctx.existingLoanMonthlyCost },
    reasons: photos.length ? [reason('photos', 'info', { count: photos.length })] : [],
    checks,
  };
  if (!banks.length && !upis.length) return empty;

  const main = banks.length ? banks : upis;
  const reasons: Reason[] = [];

  // Every transaction once, even when two statements overlap.
  const seen = new Set<string>();
  const txns: Txn[] = [];
  for (const d of main) {
    for (const t of d.parsed!.txns) {
      const key = `${d.parsed!.accountLast4}|${t.date}|${t.direction}|${t.amount}|${t.balance ?? t.ref}`;
      if (seen.has(key)) continue;
      seen.add(key);
      txns.push(t);
    }
  }
  const months = [...new Set(main.flatMap((d) => fullMonths(d.parsed!.from ?? d.parsed!.txns[0].date, d.parsed!.to ?? d.parsed!.txns.at(-1)!.date)))].sort();
  const inMonths = (t: Txn) => months.includes(monthOf(t.date));

  // Not income: own transfers, loans, refunds, reversals, interest, government benefits.
  const removed = new Map<NonIncomeReason | 'round_trip', { count: number; amount: number }>();
  const remove = (why: NonIncomeReason | 'round_trip', t: Txn) => {
    const r = removed.get(why) ?? { count: 0, amount: 0 };
    removed.set(why, { count: r.count + 1, amount: r.amount + t.amount });
  };
  const credits = txns.filter((t) => t.direction === 'in' && inMonths(t));
  const income = credits.filter((t) => {
    if (t.nonIncome) remove(t.nonIncome, t);
    return !t.nonIncome;
  });

  // Money going round: in from someone and straight back to them (or out and straight back), similar amount.
  const debits = txns.filter((t) => t.direction === 'out' && t.partyKey && !t.nonIncome);
  const roundTrip = new Set<Txn>();
  for (const c of income) {
    if (!c.partyKey || c.amount < SAFE.roundTripMinRupees * 100) continue;
    const d = debits.find(
      (x) =>
        !roundTrip.has(x) &&
        x.partyKey === c.partyKey &&
        Math.abs(daysBetween(c.date, x.date)) <= SAFE.roundTripDays &&
        x.amount >= c.amount * 0.8 &&
        x.amount <= c.amount * 1.2,
    );
    if (d) {
      roundTrip.add(c);
      roundTrip.add(d);
      remove('round_trip', c);
    }
  }
  const counted = income.filter((t) => !roundTrip.has(t));

  // Month by month.
  const figures: MonthFigure[] = months.map((month) => ({
    month,
    income: rupees(counted.filter((t) => monthOf(t.date) === month).reduce((s, t) => s + t.amount, 0)),
    out: rupees(
      txns.filter((t) => t.direction === 'out' && monthOf(t.date) === month && t.nonIncome !== 'own_transfer' && !roundTrip.has(t)).reduce((s, t) => s + t.amount, 0),
    ),
    steady: true,
  }));

  // A sudden jump in the last two months: flagged, and the steady months are used.
  const jumps: string[] = [];
  if (figures.length >= 4) {
    const base = median(figures.slice(0, -2).map((f) => f.income));
    for (const f of figures.slice(-2)) {
      if (base > 0 && f.income > base * SAFE.jumpFactor) {
        f.steady = false;
        jumps.push(f.month);
      }
    }
  }
  const steady = figures.filter((f) => f.steady);
  const monthlyIncome = steady.length ? Math.round(steady.reduce((s, f) => s + f.income, 0) / steady.length) : null;
  const weakest = steady.length ? steady.reduce((a, b) => (b.income < a.income ? b : a)) : null;
  const moneyOut = steady.length ? Math.round(steady.reduce((s, f) => s + f.out, 0) / steady.length) : null;

  // Different payers, and how much of the money the top three give.
  const byPayer = new Map<string, number>();
  for (const t of counted) if (t.partyKey) byPayer.set(t.partyKey, (byPayer.get(t.partyKey) ?? 0) + t.amount);
  const payers = byPayer.size;
  const total = counted.reduce((s, t) => s + t.amount, 0);
  const top3 = [...byPayer.values()].sort((a, b) => b - a).slice(0, 3).reduce((s, v) => s + v, 0);
  const topShare = total ? Math.round((top3 / total) * 100) : 0;

  // ---- Trust level: where the data comes from, then whether it checks out and looks like real business.
  let level = 0;
  let fatal = false;
  const cap = (max: number) => (level = Math.min(level, max));
  const down = () => (level = Math.max(1, level - 1));

  if (banks.length) {
    const levels = banks.map((d) => {
      const sig = d.signature;
      if (sig?.state === 'valid') return sig.chain === 'trusted' && signerIsBank(sig, d.parsed!.institution) ? 3 : 2;
      return 2;
    });
    level = Math.min(...levels);
    for (const d of banks) {
      const sig = d.signature;
      if (sig?.state === 'valid') {
        reasons.push(
          sig.chain === 'trusted' && signerIsBank(sig, d.parsed!.institution)
            ? reason('source_signed', 'ok', { bank: d.parsed!.institution })
            : reason('source_signed_unchecked', 'warn', { bank: d.parsed!.institution, signer: sig.signer ?? '' }),
        );
      } else if (sig?.state === 'invalid') {
        fatal = true;
        reasons.push(reason('signature_broken', 'bad', { bank: d.parsed!.institution }));
      } else reasons.push(reason('source_unsigned', 'warn', { bank: d.parsed!.institution }));
    }
  } else {
    level = 1;
    reasons.push(reason('source_upi_only', 'warn', { app: upis[0].parsed!.institution }));
  }

  const all = main.map((d) => checks[d.id]);
  const find = (id: Check['id']) => all.map((cs) => cs.find((c) => c.id === id)).filter((c): c is Check => !!c);

  for (const c of find('edited_with')) {
    down();
    reasons.push(reason('edited_with', 'warn', { tool: String(c.values?.tool ?? '') }));
  }
  const balances = find('balances');
  const broken = balances.filter((c) => c.result === 'fail');
  if (broken.length) {
    fatal = true;
    reasons.push(reason('balances_broken', 'bad', { rows: broken.reduce((s, c) => s + Number(c.values?.rows ?? 0), 0), date: String(broken[0].values?.date ?? '') }));
  } else if (balances.some((c) => c.result === 'pass')) {
    reasons.push(reason('balances_ok', 'ok', { rows: balances.reduce((s, c) => s + Number(c.values?.rows ?? 0), 0) }));
  }

  const names = find('name');
  if (names.some((c) => c.result === 'fail')) {
    cap(1);
    reasons.push(reason('name_mismatch', 'bad'));
  } else if (names.some((c) => c.result === 'pass')) reasons.push(reason('name_ok', 'ok'));
  else reasons.push(reason('name_unknown', 'info'));

  const accounts = find('account');
  if (accounts.some((c) => c.result === 'fail')) {
    down();
    reasons.push(reason('account_mismatch', 'bad'));
  } else if (accounts.some((c) => c.result === 'pass')) reasons.push(reason('account_ok', 'ok', { last4: String(accounts.find((c) => c.result === 'pass')!.values?.last4 ?? '') }));
  else reasons.push(reason('account_unknown', 'info'));

  const recent = find('recent');
  const newest = recent.reduce<Check | undefined>((best, c) => (!best || Number(c.values?.days ?? 1e9) < Number(best.values?.days ?? 1e9) ? c : best), undefined);
  if (newest?.result === 'pass') reasons.push(reason('recent_ok', 'ok', { date: String(newest.values?.date ?? '') }));
  else if (newest) {
    if (newest.result === 'fail') down();
    reasons.push(reason('recent_old', 'warn', { date: String(newest.values?.date ?? ''), days: Number(newest.values?.days ?? 0) }));
  }

  if (figures.length >= 6) reasons.push(reason('months_ok', 'ok', { months: figures.length }));
  else {
    cap(figures.length >= 3 ? 2 : 1);
    reasons.push(reason('months_short', 'warn', { months: figures.length }));
  }

  if (payers < 10 || topShare > 50) {
    down();
    reasons.push(reason('payers_few', 'warn', { payers, share: topShare }));
  } else reasons.push(reason('payers_ok', 'ok', { payers, months: figures.length }));

  const roundTripIn = removed.get('round_trip');
  if (roundTripIn) {
    if (roundTripIn.amount > total * 0.1) down();
    reasons.push(reason('round_trip', 'warn', { amount: rupees(roundTripIn.amount), count: roundTripIn.count }));
  } else reasons.push(reason('round_trip_none', 'ok'));

  if (jumps.length) reasons.push(reason('jump', 'warn', { months: jumps.join(', ') }));

  for (const [why, r] of removed) if (why !== 'round_trip') reasons.push(reason(`removed_${why}`, 'info', { amount: rupees(r.amount), count: r.count }));

  if (banks.length) {
    const bankFrom = banks.map((d) => d.parsed!.from!).sort()[0];
    const bankTo = banks.map((d) => d.parsed!.to!).sort().at(-1)!;
    for (const u of upis) {
      const c = upiCrossCheck(u.parsed!, txns, bankFrom, bankTo);
      checks[u.id] = [...checks[u.id].filter((x) => x.id !== 'upi_match'), c];
      if (c.result === 'fail') down();
      if (c.result !== 'unknown') reasons.push(reason(c.result === 'pass' ? 'upi_match_ok' : 'upi_match_low', c.result === 'pass' ? 'ok' : 'warn', { percent: Number(c.values?.percent ?? 0), app: u.parsed!.institution }));
    }
  }

  if (photos.length) reasons.push(reason('photos', 'info', { count: photos.length }));
  if (ctx.existingLoanMonthlyCost > 0) reasons.push(reason('existing_loans', 'info', { amount: ctx.existingLoanMonthlyCost }));
  reasons.push(reason('not_profit', 'info'));

  if (fatal) level = 0;
  const trust = LEVELS[level];

  // ---- Safe instalment and loan amount, from the weakest month.
  let safeInstalment: number | null = null;
  let safeLoanAmount: number | null = null;
  const share = trust === 'not_usable' ? null : SAFE.instalmentShare[trust];
  if (share !== null && weakest && ctx.monthlyExpenses != null) {
    // The owner's total includes debt payments. Recorded debits may include the same bills.
    // Use the larger spending figure each month without counting those payments twice.
    const expenses = ctx.monthlyExpenses;
    const remaining = Math.min(...figures.map((m) => m.income - Math.max(m.out, expenses)));
    const receiptCap = weakest.income * share - ctx.existingLoanMonthlyCost;
    safeInstalment = Math.max(0, Math.floor(Math.min(remaining, receiptCap) / 100) * 100);
    const r = SAFE.ratePercent / 100 / 12;
    safeLoanAmount = Math.floor((safeInstalment * (1 - (1 + r) ** -SAFE.months)) / r / 1000) * 1000;
  }

  // A changed statement: no figures at all, they may come from the changed copy.
  const shown = trust !== 'not_usable';
  return {
    status: 'ready',
    trust,
    source: banks.length ? 'bank_statement' : 'upi_statement',
    monthlyIncome: shown ? monthlyIncome : null,
    weakestMonth: shown && weakest ? { month: weakest.month, income: weakest.income } : null,
    moneyOut: shown ? moneyOut : null,
    months: shown ? figures : [],
    payers,
    removed: [...removed].map(([why, r]) => ({ reason: why, count: r.count, amount: rupees(r.amount) })),
    safeInstalment,
    safeLoanAmount,
    monthlyExpenses: ctx.monthlyExpenses ?? null,
    assumptions: {
      instalmentSharePercent: share === null ? null : share * 100,
      ratePercent: SAFE.ratePercent,
      months: SAFE.months,
      existingLoanMonthlyCost: ctx.existingLoanMonthlyCost,
    },
    reasons,
    checks,
  };
}

function median(values: number[]) {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
