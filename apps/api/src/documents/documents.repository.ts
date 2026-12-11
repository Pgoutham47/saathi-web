import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, isNotNull } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { applicationApprovals, applications, lendingFiles, documents, udyamRegistrations } from '../db/schema.js';

export type DocumentRow = typeof documents.$inferSelect;
export type NewDocument = typeof documents.$inferInsert;

@Injectable()
export class DocumentsRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  list(applicationId: string) {
    return this.db.select().from(documents).where(eq(documents.applicationId, applicationId)).orderBy(asc(documents.createdAt));
  }

  async fromRejectedFiles(userId: string) {
    const rows = await this.db.select({ document: documents }).from(documents)
      .innerJoin(applications, eq(applications.id, documents.applicationId))
      .innerJoin(lendingFiles, eq(lendingFiles.applicationId, applications.id))
      .where(and(eq(documents.userId, userId), eq(applications.userId, userId), isNotNull(applications.closedAt),
        eq(lendingFiles.status, 'rejected'), eq(documents.status, 'accepted'), isNotNull(documents.storageKey)))
      .orderBy(desc(documents.createdAt));
    return rows.map((r) => r.document);
  }

  async add(row: NewDocument) {
    const [saved] = await this.db.insert(documents).values(row).returning();
    return saved;
  }

  /** Serialize accepted copies for one file. A retried reuse or upload keeps one encrypted copy. */
  async addAccepted(row: NewDocument) {
    return this.db.transaction(async (tx) => {
      await tx.select({ id: applications.id }).from(applications).where(eq(applications.id, row.applicationId)).for('update');
      const [duplicate] = await tx.select().from(documents)
        .where(and(eq(documents.applicationId, row.applicationId), eq(documents.sha256, row.sha256), eq(documents.status, 'accepted'))).limit(1);
      if (duplicate) return { document: duplicate, inserted: false };
      const [document] = await tx.insert(documents).values(row).returning();
      return { document, inserted: true };
    });
  }

  async remove(applicationId: string, id: string) {
    const [row] = await this.db
      .delete(documents)
      .where(and(eq(documents.id, id), eq(documents.applicationId, applicationId)))
      .returning();
    return row ?? null;
  }

  /** Delete my data: every document row, Udyam record and approval of this person. Returns the files to remove. */
  async eraseFor(userId: string) {
    return this.db.transaction(async (tx) => {
      const rows = await tx.delete(documents).where(eq(documents.userId, userId)).returning({ storageKey: documents.storageKey });
      await tx.delete(applicationApprovals).where(eq(applicationApprovals.userId, userId));
      await tx.delete(udyamRegistrations).where(eq(udyamRegistrations.userId, userId));
      return rows.map((r) => r.storageKey).filter((k): k is string => !!k);
    });
  }
}
