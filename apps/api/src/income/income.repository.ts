import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, getColumns } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { incomeDocuments } from '../db/schema.js';
import { openBytes, sealBytes } from '../documents/storage.js';

export type IncomeDocument = typeof incomeDocuments.$inferSelect;
export type NewIncomeDocument = typeof incomeDocuments.$inferInsert;
export type IncomeDocumentRow = Omit<IncomeDocument, 'content'>;

const { content: _content, ...withoutContent } = getColumns(incomeDocuments);

/** The files given as proof of income. Lists never load the files themselves. */
@Injectable()
export class IncomeRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** Adds a file; null when the same file is already on this application. */
  async add(doc: NewIncomeDocument): Promise<IncomeDocumentRow | null> {
    // The file is kept encrypted (DOCUMENT_KEY), like document photos.
    const [row] = await this.db.insert(incomeDocuments).values({ ...doc, content: sealBytes(doc.content) }).onConflictDoNothing().returning(withoutContent);
    return row ?? null;
  }

  list(applicationId: string): Promise<IncomeDocumentRow[]> {
    return this.db.select(withoutContent).from(incomeDocuments).where(eq(incomeDocuments.applicationId, applicationId)).orderBy(asc(incomeDocuments.createdAt));
  }

  async file(applicationId: string, id: string) {
    const [row] = await this.db
      .select({ content: incomeDocuments.content, mimeType: incomeDocuments.mimeType, fileName: incomeDocuments.fileName })
      .from(incomeDocuments)
      .where(and(eq(incomeDocuments.id, id), eq(incomeDocuments.applicationId, applicationId)));
    return row ? { ...row, content: openBytes(row.content) } : null;
  }

  async remove(applicationId: string, id: string) {
    const rows = await this.db
      .delete(incomeDocuments)
      .where(and(eq(incomeDocuments.id, id), eq(incomeDocuments.applicationId, applicationId)))
      .returning({ id: incomeDocuments.id, kind: incomeDocuments.kind });
    return rows[0] ?? null;
  }
}
