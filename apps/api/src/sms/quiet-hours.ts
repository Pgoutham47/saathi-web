/** Saathi works on India time (UTC+5:30, no summer time). */
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const shifted = (at: Date) => new Date(at.getTime() + IST_OFFSET_MS);

/** The date in India, YYYY-MM-DD. */
export const istDate = (at: Date) => shifted(at).toISOString().slice(0, 10);

/** Midnight in India on the day of `at`. */
export const istDayStart = (at: Date) => new Date(Date.parse(`${istDate(at)}T00:00:00Z`) - IST_OFFSET_MS);

/** No texts at night: between `start` and `end` o'clock India time (21 to 8 by default). */
export function inQuietHours(at: Date, start: number, end: number) {
  const s = shifted(at);
  const hour = s.getUTCHours() + s.getUTCMinutes() / 60;
  if (start === end) return false;
  return start > end ? hour >= start || hour < end : hour >= start && hour < end;
}
