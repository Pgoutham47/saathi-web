import { reportSchema } from './helper-reports.rules.js';

describe('an owner reporting a helper who asked for money', () => {
  it('needs nothing: "someone else", amount and note unknown', () => {
    expect(reportSchema.parse({})).toEqual({ linkId: null, amount: null, note: null });
  });

  it('keeps the helper, the amount in rupees and a trimmed note', () => {
    const linkId = '5f0c6b8e-1c1e-4a4a-9a7a-1b2c3d4e5f60';
    expect(reportSchema.parse({ linkId, amount: 500, note: '  He asked for ₹500 to send the file.  ' })).toEqual({ linkId, amount: 500, note: 'He asked for ₹500 to send the file.' });
  });

  it('treats an empty note as no note', () => {
    expect(reportSchema.parse({ note: '   ' }).note).toBeNull();
  });

  it.each([
    [{ linkId: 'not-a-uuid' }],
    [{ amount: 0 }],
    [{ amount: -100 }],
    [{ amount: 12.5 }],
    [{ amount: 10_000_001 }],
    [{ amount: '500' }],
    [{ note: 'x'.repeat(301) }],
  ])('refuses %j', (body) => {
    expect(reportSchema.safeParse(body).success).toBe(false);
  });
});
