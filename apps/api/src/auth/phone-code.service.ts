import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, gt, lt, lte, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { phoneCodes } from '../db/schema.js';

export const PHONE_CODE_OPTIONS = Symbol('PHONE_CODE_OPTIONS');

export interface PhoneCodeOptions {
  /** Secret mixed into every stored code, so a leaked table can't be checked offline. */
  secret: string;
  /** 'log': development only, the code is logged and returned to the caller. 'sms': sent by SMS (not built yet). */
  delivery: 'log' | 'sms';
  /** How long a code works, in ms. */
  ttlMs: number;
  /** Wrong guesses allowed per code. */
  maxAttempts: number;
  /** Clock, for tests. */
  now?: () => number;
}

export const CODE_LENGTH = 6;

/**
 * One-time sign-in codes sent to a phone.
 * - Only an HMAC of the code is stored, and one code per phone: asking again replaces it.
 * - Each code takes `maxAttempts` guesses, counted before checking, in one statement, so parallel guesses can't skip the count.
 * - A code works once: the right guess deletes it in the same statement that checks it hasn't been used up.
 * The routes add rate limits per phone and per IP address on top.
 */
@Injectable()
export class PhoneCodeService {
  private readonly logger = new Logger('PhoneCodes');

  constructor(
    @InjectDrizzle() private readonly db: Database,
    @Inject(PHONE_CODE_OPTIONS) private readonly options: PhoneCodeOptions,
  ) {}

  private now() {
    return new Date(this.options.now?.() ?? Date.now());
  }

  private hash(phone: string, code: string) {
    return createHmac('sha256', this.options.secret).update(`${phone}:${code}`).digest('hex');
  }

  /**
   * Makes a new code and delivers it. Returns the code only when delivery is 'log' (development).
   * `phone` is the key the code is stored under: a phone for sign-in, or a namespaced key (helper link, member consent,
   * send) for the other codes. `to` is the phone it goes to; it defaults to the key, so it must be given for namespaced keys.
   */
  async send(phone: string, to: string | null = phone): Promise<{ devCode?: string }> {
    if (!to || !/^\+91[6-9]\d{9}$/.test(to)) throw new Error('A code needs a phone to go to.');
    const code = String(randomInt(0, 10 ** CODE_LENGTH)).padStart(CODE_LENGTH, '0');
    const now = this.now();
    const row = { phone, codeHash: this.hash(phone, code), attempts: 0, createdAt: now, expiresAt: new Date(now.getTime() + this.options.ttlMs) };
    await this.db.insert(phoneCodes).values(row).onConflictDoUpdate({ target: phoneCodes.phone, set: row });
    await this.db.delete(phoneCodes).where(lte(phoneCodes.expiresAt, now));
    if (this.options.delivery === 'log') {
      this.logger.warn(`Development code for …${to.slice(-4)}: ${code}`);
      return { devCode: code };
    }
    throw new Error('SMS delivery is not set up yet. Set OTP_DELIVERY=log for development.');
  }

  /** A keyed hash of a phone number: tells whether two numbers are the same without keeping either. */
  phoneTag(phone: string) {
    return createHmac('sha256', this.options.secret).update(`phone-tag:${phone}`).digest('hex');
  }

  /** True if the code is right; the code is then used up. */
  async verify(phone: string, code: string): Promise<boolean> {
    const typed = code.replace(/[\s-]/g, '');
    if (!new RegExp(`^\\d{${CODE_LENGTH}}$`).test(typed)) return false;
    const now = this.now();
    // Count the guess first, in one statement, and only while guesses remain and the code is live.
    const [row] = await this.db
      .update(phoneCodes)
      .set({ attempts: sql`${phoneCodes.attempts} + 1` })
      .where(and(eq(phoneCodes.phone, phone), gt(phoneCodes.expiresAt, now), lt(phoneCodes.attempts, this.options.maxAttempts)))
      .returning({ codeHash: phoneCodes.codeHash });
    if (!row) return false;
    const expected = Buffer.from(row.codeHash, 'hex');
    const actual = Buffer.from(this.hash(phone, typed), 'hex');
    if (!timingSafeEqual(expected, actual)) return false;
    // Use it up. Of two right guesses at once, only one deletes the row.
    const used = await this.db
      .delete(phoneCodes)
      .where(and(eq(phoneCodes.phone, phone), eq(phoneCodes.codeHash, row.codeHash)))
      .returning({ phone: phoneCodes.phone });
    return used.length > 0;
  }
}
