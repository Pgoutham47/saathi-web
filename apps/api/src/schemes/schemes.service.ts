import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, sql } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import type { Database } from '../db/database.js';
import { schemeVersions } from '../db/schema.js';
import { runSchemeTests } from './engine.js';
import { schemeDataSchema, type SchemeData } from './scheme.schema.js';

export interface LiveScheme {
  versionId: string;
  version: number;
  data: SchemeData;
}

/** Checks scheme data: its shape, then its own test cases. */
export function validateScheme(input: unknown): { data: SchemeData; testFailures: string[] } {
  const parsed = schemeDataSchema.safeParse(input);
  if (!parsed.success) {
    throw new BadRequestException({
      message: 'The scheme data is not valid.',
      issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    });
  }
  return { data: parsed.data, testFailures: runSchemeTests(parsed.data) };
}

/**
 * The scheme catalog. Admins write versions; a version goes live only after a second admin
 * (not its author) has checked it against the sources, and only if all its test cases pass.
 */
@Injectable()
export class SchemesService {
  private live: LiveScheme[] | null = null;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly audit: AuditService,
  ) {}

  /** The live rules of every scheme. Cached until a version goes live. */
  async liveSchemes(): Promise<LiveScheme[]> {
    if (!this.live) {
      const rows = await this.db.select().from(schemeVersions).where(eq(schemeVersions.status, 'live'));
      this.live = rows.map((r) => ({ versionId: r.id, version: r.version, data: r.data }));
    }
    return this.live;
  }

  /** Every scheme with its versions, newest first, for the admin list. */
  listVersions() {
    return this.db
      .select({
        id: schemeVersions.id,
        schemeId: schemeVersions.schemeId,
        version: schemeVersions.version,
        status: schemeVersions.status,
        name: sql<string>`${schemeVersions.data}->'name'->>'en'`,
        createdBy: schemeVersions.createdBy,
        createdAt: schemeVersions.createdAt,
        submittedAt: schemeVersions.submittedAt,
        reviewedBy: schemeVersions.reviewedBy,
        reviewedAt: schemeVersions.reviewedAt,
      })
      .from(schemeVersions)
      .orderBy(schemeVersions.schemeId, desc(schemeVersions.version));
  }

  async getVersion(id: string) {
    const [row] = await this.db.select().from(schemeVersions).where(eq(schemeVersions.id, id));
    if (!row) throw new NotFoundException('No such scheme version.');
    return { ...row, testFailures: runSchemeTests(row.data) };
  }

  /** A new draft: version 1 of a new scheme, or the next version of an existing one. */
  async createDraft(input: unknown, authorId: string) {
    const { data, testFailures } = validateScheme(input);
    const [row] = await this.db.transaction(async (tx) => {
      const [{ next }] = await tx
        .select({ next: sql<number>`coalesce(max(${schemeVersions.version}), 0) + 1` })
        .from(schemeVersions)
        .where(eq(schemeVersions.schemeId, data.id));
      return tx
        .insert(schemeVersions)
        .values({ schemeId: data.id, version: Number(next), data, createdBy: authorId })
        .returning();
    });
    await this.audit.record('scheme.draft-saved', { actorId: authorId, details: { schemeId: data.id, version: row.version } });
    return { ...row, testFailures };
  }

  /** Changes a draft. Only its author can, and only while it is a draft. */
  async updateDraft(id: string, input: unknown, authorId: string) {
    const current = await this.getVersion(id);
    if (current.status !== 'draft') throw new ConflictException('Only a draft can be changed. Make a new version instead.');
    if (current.createdBy !== authorId) throw new ForbiddenException('Only the author can change a draft.');
    const { data, testFailures } = validateScheme(input);
    if (data.id !== current.schemeId) throw new BadRequestException('The scheme id cannot change.');
    const [row] = await this.db
      .update(schemeVersions)
      .set({ data })
      .where(and(eq(schemeVersions.id, id), eq(schemeVersions.status, 'draft')))
      .returning();
    if (!row) throw new ConflictException('The draft was changed at the same time. Reload it.');
    await this.audit.record('scheme.draft-saved', { actorId: authorId, details: { schemeId: row.schemeId, version: row.version } });
    return { ...row, testFailures };
  }

  /**
   * Throws a draft away. Only its author can, and only while it is a draft: a version that was sent for checking,
   * went live or was sent back stays, as the record of what was checked.
   */
  async deleteDraft(id: string, authorId: string) {
    const current = await this.getVersion(id);
    if (current.status !== 'draft') throw new ConflictException('Only a draft can be deleted.');
    if (current.createdBy !== authorId) throw new ForbiddenException('Only the author can delete a draft.');
    const [row] = await this.db
      .delete(schemeVersions)
      .where(and(eq(schemeVersions.id, id), eq(schemeVersions.status, 'draft')))
      .returning({ schemeId: schemeVersions.schemeId, version: schemeVersions.version });
    if (!row) throw new ConflictException('The draft was changed at the same time. Reload it.');
    await this.audit.record('scheme.draft-deleted', { actorId: authorId, details: { schemeId: row.schemeId, version: row.version } });
    return { ok: true };
  }

  /** The author sends a draft for checking. Its test cases must all pass. */
  async submit(id: string, authorId: string) {
    const current = await this.getVersion(id);
    if (current.createdBy !== authorId) throw new ForbiddenException('Only the author can send a draft for checking.');
    if (current.testFailures.length) {
      throw new BadRequestException({ message: 'Fix the failing test cases first.', issues: current.testFailures });
    }
    const [row] = await this.db
      .update(schemeVersions)
      .set({ status: 'in_review', submittedAt: new Date() })
      .where(and(eq(schemeVersions.id, id), eq(schemeVersions.status, 'draft')))
      .returning();
    if (!row) throw new ConflictException('Only a draft can be sent for checking.');
    await this.audit.record('scheme.submitted', { actorId: authorId, details: { schemeId: row.schemeId, version: row.version } });
    return row;
  }

  /**
   * A second admin approves a version after checking every condition against its source.
   * It goes live and the previous live version is retired, in one transaction.
   */
  async approve(id: string, reviewerId: string, note: string | undefined) {
    const current = await this.getVersion(id);
    if (current.createdBy === reviewerId) throw new ForbiddenException('A second person must check it: you wrote this version.');
    if (current.status !== 'in_review') throw new ConflictException('Only a version sent for checking can be approved.');
    if (current.testFailures.length) throw new BadRequestException({ message: 'Its test cases fail.', issues: current.testFailures });
    const row = await this.db.transaction(async (tx) => {
      await tx
        .update(schemeVersions)
        .set({ status: 'retired' })
        .where(and(eq(schemeVersions.schemeId, current.schemeId), eq(schemeVersions.status, 'live')));
      const [approved] = await tx
        .update(schemeVersions)
        .set({ status: 'live', reviewedBy: reviewerId, reviewedAt: new Date(), reviewNote: note ?? null })
        .where(and(eq(schemeVersions.id, id), eq(schemeVersions.status, 'in_review')))
        .returning();
      if (!approved) throw new ConflictException('It was approved or rejected at the same time.');
      return approved;
    });
    this.live = null;
    await this.audit.record('scheme.approved', { actorId: reviewerId, details: { schemeId: row.schemeId, version: row.version } });
    return row;
  }

  /** A second admin sends a version back, with the reason. */
  async reject(id: string, reviewerId: string, note: string) {
    const current = await this.getVersion(id);
    if (current.createdBy === reviewerId) throw new ForbiddenException('A second person must check it: you wrote this version.');
    const [row] = await this.db
      .update(schemeVersions)
      .set({ status: 'rejected', reviewedBy: reviewerId, reviewedAt: new Date(), reviewNote: note })
      .where(and(eq(schemeVersions.id, id), eq(schemeVersions.status, 'in_review')))
      .returning();
    if (!row) throw new ConflictException('Only a version sent for checking can be rejected.');
    await this.audit.record('scheme.rejected', { actorId: reviewerId, details: { schemeId: row.schemeId, version: row.version } });
    return row;
  }
}
