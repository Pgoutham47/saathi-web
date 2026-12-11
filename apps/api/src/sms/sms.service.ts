import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, gte, sql } from 'drizzle-orm';
import { ConsentService } from '../consent/consent.service.js';
import type { Database } from '../db/database.js';
import { applications, smsMessages, users, type Language } from '../db/schema.js';
import { inQuietHours, istDayStart } from './quiet-hours.js';
import { assertSafeSms } from './sms-safety.js';
import { SMS_SENDER, type SmsSender } from './sms-sender.js';

export interface SmsPolicy {
  quietStartHour: number;
  quietEndHour: number;
  /** Most texts one person gets in one day (India time). */
  dailyCap: number;
}

export interface ApplicantSms {
  applicationId: string;
  taskId?: string;
  /** The same key is sent at most once. */
  dedupeKey: string;
  template: string;
  /** Builds the text in the applicant's language. */
  text: (language: Language) => string;
  now: Date;
}

/** sent · duplicate: already sent · deferred: night time or today's limit reached, try later · skipped: may not text this person · failed. */
export type SmsOutcome =
  | { status: 'sent'; id: string }
  | { status: 'duplicate' }
  | { status: 'deferred'; why: 'quiet_hours' | 'daily_cap' }
  | { status: 'skipped'; why: 'no_phone' | 'not_applicant' | 'no_consent' }
  | { status: 'failed' };

/** Somebody tried to text a number that is not the applicant's own. Never allowed. */
export class RecipientRefusedError extends Error {
  constructor() {
    super('SMS refused: only the applicant’s own phone can be texted');
    this.name = 'RecipientRefusedError';
  }
}

/**
 * Texts to applicants. The only way the agent can send an SMS: the number is always the applicant's own (looked up here,
 * never passed in), only with their current consent, never at night, at most `dailyCap` a day, each reminder once,
 * and the text is checked for numbers, amounts and links before it goes.
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  constructor(
    @InjectDrizzle() private readonly db: Database,
    @Inject(SMS_SENDER) private readonly sender: SmsSender,
    private readonly consent: ConsentService,
  ) {}

  get driver() {
    return this.sender.driver;
  }

  /** `to`, when given, must be the applicant's own number; anything else is refused (and is a bug in the caller). */
  async sendToApplicant(message: ApplicantSms, policy: SmsPolicy, to?: string): Promise<SmsOutcome> {
    const [owner] = await this.db
      .select({ userId: users.id, role: users.role, phone: users.phone, language: users.language, deletedAt: users.deletedAt })
      .from(applications)
      .innerJoin(users, eq(users.id, applications.userId))
      .where(eq(applications.id, message.applicationId));
    if (!owner) return { status: 'skipped', why: 'no_phone' };
    if (to !== undefined && to !== owner.phone) throw new RecipientRefusedError();
    if (owner.role !== 'applicant') return { status: 'skipped', why: 'not_applicant' };
    if (!owner.phone || owner.deletedAt) return { status: 'skipped', why: 'no_phone' };
    if (!(await this.consent.current(owner.userId))) return { status: 'skipped', why: 'no_consent' };

    const text = message.text(owner.language);
    assertSafeSms(text);
    if (inQuietHours(message.now, policy.quietStartHour, policy.quietEndHour)) return { status: 'deferred', why: 'quiet_hours' };

    // Claim the message under a per-person lock, so two runs at once can't both send it or both squeeze under the cap.
    const claim = await this.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`sms:${owner.userId}`}))`);
      const [dup] = await tx
        .select({ id: smsMessages.id })
        .from(smsMessages)
        .where(and(eq(smsMessages.dedupeKey, message.dedupeKey), sql`${smsMessages.status} <> 'failed'`));
      if (dup) return 'duplicate' as const;
      const [{ today }] = await tx
        .select({ today: sql<number>`count(*)::int` })
        .from(smsMessages)
        .where(and(eq(smsMessages.userId, owner.userId), gte(smsMessages.createdAt, istDayStart(message.now))));
      if (today >= policy.dailyCap) return 'daily_cap' as const;
      const [row] = await tx
        .insert(smsMessages)
        .values({
          userId: owner.userId,
          applicationId: message.applicationId,
          taskId: message.taskId ?? null,
          dedupeKey: message.dedupeKey,
          template: message.template,
          language: owner.language,
          text,
          status: 'sending',
          driver: this.sender.driver,
          createdAt: message.now,
        })
        .returning({ id: smsMessages.id });
      return row;
    });
    if (claim === 'duplicate') return { status: 'duplicate' };
    if (claim === 'daily_cap') return { status: 'deferred', why: 'daily_cap' };

    try {
      const { ref } = await this.sender.send(owner.phone, text);
      await this.db.update(smsMessages).set({ status: 'sent', providerRef: ref, sentAt: message.now }).where(eq(smsMessages.id, claim.id));
      return { status: 'sent', id: claim.id };
    } catch (error) {
      this.logger.warn(`SMS not sent (${this.sender.driver}): ${error instanceof Error ? error.message : 'unknown error'}`);
      await this.db.update(smsMessages).set({ status: 'failed' }).where(eq(smsMessages.id, claim.id));
      return { status: 'failed' };
    }
  }
}
