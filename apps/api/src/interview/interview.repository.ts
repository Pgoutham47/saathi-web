import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import {
  agentMessages,
  applicationApprovals,
  applications,
  existingLoans,
  profiles,
  type ApplicationChoice,
  type ApplicationStage,
} from '../db/schema.js';
import type { Facts } from '../profile/facts.js';

export type Application = typeof applications.$inferSelect;
export type ExistingLoan = typeof existingLoans.$inferSelect;
export type NewLoan = Pick<ExistingLoan, 'lenderType' | 'amount' | 'rateBasisPoints' | 'ratePeriod'>;

/** Stores the applicant's answers, current loans, applications and the conversation. */
@Injectable()
export class InterviewRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async getFacts(userId: string): Promise<Facts> {
    const [row] = await this.db.select({ facts: profiles.facts }).from(profiles).where(eq(profiles.userId, userId));
    return row?.facts ?? {};
  }

  /** Merges new answers into the saved ones, in one statement. */
  async saveFacts(userId: string, changes: Facts): Promise<Facts> {
    const [row] = await this.db
      .insert(profiles)
      .values({ userId, facts: changes })
      .onConflictDoUpdate({
        target: profiles.userId,
        set: { facts: sql`${profiles.facts} || excluded.facts`, updatedAt: new Date() },
      })
      .returning({ facts: profiles.facts });
    return row.facts;
  }

  listLoans(userId: string) {
    return this.db.select().from(existingLoans).where(eq(existingLoans.userId, userId)).orderBy(asc(existingLoans.createdAt));
  }

  async addLoan(userId: string, loan: NewLoan) {
    const [row] = await this.db.insert(existingLoans).values({ userId, ...loan }).returning();
    return row;
  }

  async removeLoan(userId: string, loanId: string) {
    const rows = await this.db
      .delete(existingLoans)
      .where(and(eq(existingLoans.id, loanId), eq(existingLoans.userId, userId)))
      .returning({ id: existingLoans.id });
    return rows.length > 0;
  }

  async openApplication(userId: string): Promise<Application | null> {
    const [row] = await this.db
      .select()
      .from(applications)
      .where(and(eq(applications.userId, userId), isNull(applications.closedAt)));
    return row ?? null;
  }

  /** The open application, made if there is none (one per person; the index makes it safe under races). */
  async openOrCreateApplication(userId: string): Promise<{ application: Application; created: boolean }> {
    const [created] = await this.db.insert(applications).values({ userId }).onConflictDoNothing().returning();
    if (created) return { application: created, created: true };
    return { application: (await this.openApplication(userId))!, created: false };
  }

  async getApplication(id: string, userId: string): Promise<Application | null> {
    const [row] = await this.db
      .select()
      .from(applications)
      .where(and(eq(applications.id, id), eq(applications.userId, userId)));
    return row ?? null;
  }

  async updateApplication(id: string, changes: { monthlyExpenses?: number; stage?: ApplicationStage; choice?: ApplicationChoice | null; agentHistory?: unknown[]; skippedFacts?: string[] }) {
    const [row] = await this.db
      .update(applications)
      .set({ ...changes, updatedAt: new Date() })
      .where(eq(applications.id, id))
      .returning();
    return row;
  }

  /** Whether the approved file has been sent to a bank or office. After that the choice can't change. */
  async isSent(applicationId: string) {
    const [row] = await this.db
      .select({ id: applicationApprovals.id })
      .from(applicationApprovals)
      .where(and(eq(applicationApprovals.applicationId, applicationId), isNotNull(applicationApprovals.sentAt)))
      .limit(1);
    return !!row;
  }

  async addMessages(applicationId: string, messages: { role: 'agent' | 'applicant'; text: string }[]) {
    if (!messages.length) return;
    await this.db.insert(agentMessages).values(messages.map((m) => ({ applicationId, ...m })));
  }

  listMessages(applicationId: string) {
    return this.db
      .select({ id: agentMessages.id, role: agentMessages.role, text: agentMessages.text, at: agentMessages.createdAt })
      .from(agentMessages)
      .where(eq(agentMessages.applicationId, applicationId))
      .orderBy(asc(agentMessages.id));
  }

  /** Delete my data: answers, loans, conversations and applications go. */
  async eraseFor(userId: string) {
    await this.db.transaction(async (tx) => {
      const ids = (await tx.select({ id: applications.id }).from(applications).where(eq(applications.userId, userId))).map((r) => r.id);
      if (ids.length) await tx.delete(agentMessages).where(inArray(agentMessages.applicationId, ids));
      await tx.delete(applications).where(eq(applications.userId, userId));
      await tx.delete(existingLoans).where(eq(existingLoans.userId, userId));
      await tx.delete(profiles).where(eq(profiles.userId, userId));
    });
  }
}
