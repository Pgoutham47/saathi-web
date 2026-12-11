import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import type { Database } from '../db/database.js';
import { consents, type Language } from '../db/schema.js';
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

  /** Withdraws every live agreement. Returns whether there was one. */
  async withdraw(userId: string): Promise<boolean> {
    const rows = await this.db
      .update(consents)
      .set({ withdrawnAt: new Date() })
      .where(and(eq(consents.userId, userId), isNull(consents.withdrawnAt)))
      .returning({ id: consents.id });
    if (rows.length) await this.audit.record('consent.withdrawn', { actorId: userId });
    return rows.length > 0;
  }
}
