import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import type { Database } from '../db/database.js';
import { aiConsents, consents, type Language } from '../db/schema.js';
import { CURRENT_NOTICE_VERSION } from './notice.js';

@Injectable()
export class ConsentService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly audit: AuditService,
  ) {}

  /** The person's live agreement to the current notice, if any. */
  async current(userId: string) {
    const [row] = await this.db
      .select()
      .from(consents)
      .where(and(eq(consents.userId, userId), eq(consents.noticeVersion, CURRENT_NOTICE_VERSION), isNull(consents.withdrawnAt)))
      .orderBy(desc(consents.givenAt))
      .limit(1);
    return row ?? null;
  }

  /**
   * Records the yes to the current notice. `method` says how it was given, as proof (DPDP Act s.6(10)): on the person's own
   * signed-in phone, by reading out a code sent to their phone to a helper, or by a group's leader for the group.
   */
  async give(userId: string, language: Language, method: 'own-device' | 'helper-code' | 'group-leader' = 'own-device') {
    const existing = await this.current(userId);
    if (existing) return existing;
    const [row] = await this.db.insert(consents).values({ userId, noticeVersion: CURRENT_NOTICE_VERSION, language }).returning();
    await this.audit.record('consent.given', { actorId: userId, details: { noticeVersion: CURRENT_NOTICE_VERSION, language, method } });
    return row;
  }

  /** Withdraws every live agreement, and the yes to AI with it. Returns whether there was one. */
  async withdraw(userId: string): Promise<boolean> {
    const rows = await this.db
      .update(consents)
      .set({ withdrawnAt: new Date() })
      .where(and(eq(consents.userId, userId), isNull(consents.withdrawnAt)))
      .returning({ id: consents.id });
    if (rows.length) await this.audit.record('consent.withdrawn', { actorId: userId });
    await this.stopAi(userId);
    return rows.length > 0;
  }

  /**
   * Whether this person said yes to AI: their data sent to Claude (Anthropic, in the USA). Off until they say yes on
   * their own phone, and only while they also agree to the current notice. Every Claude call for an owner checks this.
   */
  async aiAllowed(userId: string): Promise<boolean> {
    if (!(await this.current(userId))) return false;
    const [row] = await this.db
      .select({ id: aiConsents.id })
      .from(aiConsents)
      .where(and(eq(aiConsents.userId, userId), isNull(aiConsents.withdrawnAt)))
      .limit(1);
    return !!row;
  }

  /** Records the person's own yes to AI. Only from their own signed-in phone: the consent routes are closed to helpers. */
  async allowAi(userId: string, language: Language) {
    if (await this.aiAllowed(userId)) return;
    await this.db.insert(aiConsents).values({ userId, noticeVersion: CURRENT_NOTICE_VERSION, language });
    await this.audit.record('ai.allowed', { actorId: userId, details: { noticeVersion: CURRENT_NOTICE_VERSION, language } });
  }

  /** Stops AI for this person. Agents and the chat stop at their next step; what was already sent can't be called back. */
  async stopAi(userId: string): Promise<boolean> {
    const rows = await this.db
      .update(aiConsents)
      .set({ withdrawnAt: new Date() })
      .where(and(eq(aiConsents.userId, userId), isNull(aiConsents.withdrawnAt)))
      .returning({ id: aiConsents.id });
    if (rows.length) await this.audit.record('ai.stopped', { actorId: userId });
    return rows.length > 0;
  }
}
