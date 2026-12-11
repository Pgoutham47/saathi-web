import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import type { Database } from '../db/database.js';
import { phoneCodes } from '../db/schema.js';
import { PhoneCodeService } from './phone-code.service.js';

describe('PhoneCodeService', () => {
  let client: PGlite;
  let db: ReturnType<typeof drizzle>;
  let clock: number;
  let service: PhoneCodeService;
  const phone = '+919845012345';

  beforeAll(async () => {
    client = new PGlite();
    db = drizzle({ client });
    await migrate(db, { migrationsFolder: './drizzle' });
  });
  afterAll(() => client.close());

  beforeEach(async () => {
    await db.delete(phoneCodes);
    clock = Date.parse('2026-12-07T10:00:00Z');
    service = new PhoneCodeService(db as unknown as Database, {
      secret: 'unit-test-secret-at-least-32-characters',
      delivery: 'log',
      ttlMs: 10 * 60_000,
      maxAttempts: 5,
      now: () => clock,
    });
  });

  it('stores only a hash of the code', async () => {
    const { devCode } = await service.send(phone);
    expect(devCode).toMatch(/^\d{6}$/);
    const [row] = await db.select().from(phoneCodes);
    expect(row.codeHash).not.toContain(devCode);
    expect(row.codeHash).toHaveLength(64);
  });

  it('accepts the right code once', async () => {
    const { devCode } = await service.send(phone);
    expect(await service.verify(phone, devCode!)).toBe(true);
    expect(await service.verify(phone, devCode!)).toBe(false);
  });

  it('accepts the code only for its own phone', async () => {
    const { devCode } = await service.send(phone);
    expect(await service.verify('+919845099999', devCode!)).toBe(false);
  });

  it('replaces the old code when a new one is asked for', async () => {
    const first = await service.send(phone);
    const second = await service.send(phone);
    if (first.devCode !== second.devCode) expect(await service.verify(phone, first.devCode!)).toBe(false);
    expect(await service.verify(phone, second.devCode!)).toBe(true);
  });

  it('stops working after 10 minutes', async () => {
    const { devCode } = await service.send(phone);
    clock += 10 * 60_000 + 1;
    expect(await service.verify(phone, devCode!)).toBe(false);
  });

  it('locks after 5 wrong guesses, even in parallel', async () => {
    const { devCode } = await service.send(phone);
    const wrong = devCode === '000000' ? '111111' : '000000';
    const results = await Promise.all(Array.from({ length: 8 }, () => service.verify(phone, wrong)));
    expect(results.every((r) => !r)).toBe(true);
    const [row] = await db.select().from(phoneCodes);
    expect(row.attempts).toBe(5);
    expect(await service.verify(phone, devCode!)).toBe(false);
  });

  it('refuses codes of the wrong shape without counting them as a hit', async () => {
    await service.send(phone);
    expect(await service.verify(phone, '')).toBe(false);
    expect(await service.verify(phone, '12345678901')).toBe(false);
  });

  it('refuses to send by SMS until a provider is built', async () => {
    const sms = new PhoneCodeService(db as unknown as Database, {
      secret: 'unit-test-secret-at-least-32-characters',
      delivery: 'sms',
      ttlMs: 60_000,
      maxAttempts: 5,
    });
    await expect(sms.send(phone)).rejects.toThrow();
  });
});
