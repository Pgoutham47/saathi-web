import type { ReadinessBand } from '../readiness/score.js';
import { pct } from './stats.js';

/**
 * The calibration report: once enough loans have repayment outcomes (Phase 4 records them at 3, 6 and 12 months, with
 * consent), does a higher readiness band really go with repaying on time? Until there are enough outcomes it says so and
 * shows nothing else: a few outcomes would mislead.
 */

export const CALIBRATION = {
  /** Loans with at least one repayment checkpoint needed before the report says anything. */
  minOutcomes: 60,
  /** Each band needs this many to be compared. */
  minPerBand: 15,
};

export interface CalibrationRow {
  band: ReadinessBand;
  score: number;
  /** Worst outcome so far (late if any checkpoint was late), null if no checkpoint yet. */
  repayment: 'on_time' | 'late' | null;
  /** The latest checkpoint recorded (3, 6 or 12), null if none. */
  months: number | null;
}

export type CalibrationReport =
  | { status: 'not_enough_outcomes'; outcomes: number; needed: number; version: string }
  | {
      status: 'ready';
      outcomes: number;
      version: string;
      bands: { band: ReadinessBand; loans: number; onTimeRate: number | null; enough: boolean }[];
      /** True when every compared band repays at least as well as the band below it. */
      ordered: boolean | null;
      byCheckpoint: { months: number; loans: number; onTimeRate: number | null }[];
    };

const ORDER: ReadinessBand[] = ['needs_work', 'getting_there', 'ready'];

export function calibrationReport(rows: CalibrationRow[], version: string, opts = CALIBRATION): CalibrationReport {
  const withOutcome = rows.filter((r) => r.repayment);
  if (withOutcome.length < opts.minOutcomes) return { status: 'not_enough_outcomes', outcomes: withOutcome.length, needed: opts.minOutcomes, version };
  const bands = ORDER.map((band) => {
    const loans = withOutcome.filter((r) => r.band === band);
    const enough = loans.length >= opts.minPerBand;
    return { band, loans: loans.length, onTimeRate: enough ? pct(loans.filter((r) => r.repayment === 'on_time').length, loans.length) : null, enough };
  });
  const compared = bands.filter((b) => b.onTimeRate !== null);
  const ordered = compared.length < 2 ? null : compared.every((b, i) => i === 0 || b.onTimeRate! >= compared[i - 1].onTimeRate!);
  const byCheckpoint = [3, 6, 12].map((months) => {
    const loans = withOutcome.filter((r) => r.months === months);
    return { months, loans: loans.length, onTimeRate: loans.length >= opts.minPerBand ? pct(loans.filter((r) => r.repayment === 'on_time').length, loans.length) : null };
  });
  return { status: 'ready', outcomes: withOutcome.length, version, bands, ordered, byCheckpoint };
}
