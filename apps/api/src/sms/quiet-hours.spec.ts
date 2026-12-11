import { inQuietHours, istDate, istDayStart } from './quiet-hours.js';

// India is UTC+5:30: 15:30 UTC is 21:00 in India, 02:30 UTC is 08:00.
describe('India time and quiet hours', () => {
  it('works out the date in India', () => {
    expect(istDate(new Date('2026-12-07T18:29:00Z'))).toBe('2026-12-07');
    expect(istDate(new Date('2026-12-07T18:31:00Z'))).toBe('2026-12-08');
    expect(istDayStart(new Date('2026-12-08T05:00:00Z')).toISOString()).toBe('2026-12-07T18:30:00.000Z');
  });

  it('is quiet from 21:00 to 08:00 India time', () => {
    expect(inQuietHours(new Date('2026-12-07T15:29:00Z'), 21, 8)).toBe(false); // 20:59
    expect(inQuietHours(new Date('2026-12-07T15:30:00Z'), 21, 8)).toBe(true); // 21:00
    expect(inQuietHours(new Date('2026-12-07T20:00:00Z'), 21, 8)).toBe(true); // 01:30
    expect(inQuietHours(new Date('2026-12-08T02:29:00Z'), 21, 8)).toBe(true); // 07:59
    expect(inQuietHours(new Date('2026-12-08T02:30:00Z'), 21, 8)).toBe(false); // 08:00
    expect(inQuietHours(new Date('2026-12-08T05:30:00Z'), 21, 8)).toBe(false); // 11:00
  });

  it('handles a quiet period inside one day, and none', () => {
    expect(inQuietHours(new Date('2026-12-08T07:30:00Z'), 13, 14)).toBe(true); // 13:00
    expect(inQuietHours(new Date('2026-12-08T09:30:00Z'), 13, 14)).toBe(false); // 15:00
    expect(inQuietHours(new Date('2026-12-08T07:30:00Z'), 0, 0)).toBe(false);
  });
});
