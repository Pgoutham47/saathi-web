/**
 * "Following the money": how many times the officer had to ask, how long each round took, and the days from receipt
 * to decision. Rounds are items asked together. Days are calendar days, to one decimal.
 */
export interface FileFigures {
  rounds: number;
  roundDays: number[];
  daysOpen: number;
  daysToDecision: number | null;
}

export interface FigureRequest {
  round: number;
  askedAt: Date;
  answeredAt: Date | null;
}

const DAY = 24 * 60 * 60 * 1000;
export const days = (from: Date, to: Date) => Math.round(((to.getTime() - from.getTime()) / DAY) * 10) / 10;

export function fileFigures(file: { receivedAt: Date; decidedAt: Date | null }, requests: FigureRequest[], now = new Date()): FileFigures {
  const byRound = new Map<number, FigureRequest[]>();
  for (const r of requests) byRound.set(r.round, [...(byRound.get(r.round) ?? []), r]);
  const roundDays = [...byRound.keys()]
    .sort((a, b) => a - b)
    .map((round) => {
      const items = byRound.get(round)!;
      const asked = new Date(Math.min(...items.map((i) => i.askedAt.getTime())));
      const open = items.some((i) => !i.answeredAt);
      const end = open ? now : new Date(Math.max(...items.map((i) => i.answeredAt!.getTime())));
      return days(asked, end);
    });
  return {
    rounds: byRound.size,
    roundDays,
    daysOpen: days(file.receivedAt, file.decidedAt ?? now),
    daysToDecision: file.decidedAt ? days(file.receivedAt, file.decidedAt) : null,
  };
}

/** Dashboard totals over many files. Averages are over decided files only. */
export function deskFigures(files: { status: string; figures: FileFigures }[]) {
  const decided = files.filter((f) => f.figures.daysToDecision !== null);
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
  return {
    files: files.length,
    decided: decided.length,
    waitingOnApplicant: files.filter((f) => f.status === 'waiting_on_applicant' || f.status === 'offer_pending').length,
    totalRounds: files.reduce((a, f) => a + f.figures.rounds, 0),
    averageRounds: avg(files.map((f) => f.figures.rounds)),
    averageDaysToDecision: avg(decided.map((f) => f.figures.daysToDecision!)),
    filesWithNoRounds: files.filter((f) => f.figures.rounds === 0).length,
  };
}
