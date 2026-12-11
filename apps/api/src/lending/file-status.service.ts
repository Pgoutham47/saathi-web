import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, desc, eq, max, notInArray } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { bankOffers, fileEvents, fileRequests, lendingFiles, organisations, type FileEventType, type LendingFileStatus } from '../db/schema.js';
import { FileEventsBus, type FileEvent } from './file-events.bus.js';
import { fileFigures, type FileFigures } from './figures.js';
import { totals } from './bank-offer.js';
import { waitingOn } from './moves.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
export type NewFileEvent = Omit<FileEvent, 'id' | 'at' | 'requestId' | 'details' | 'actorId'> & Partial<Pick<FileEvent, 'requestId' | 'details' | 'actorId'>>;

export interface RequestSummary {
  id: string;
  round: number;
  kind: 'document' | 'question';
  documentKind: string | null;
  note: string | null;
  status: 'open' | 'answered';
  askedAt: Date;
  answeredAt: Date | null;
}

export interface FileSummary {
  fileId: string;
  applicationId: string;
  applicantId: string;
  status: LendingFileStatus;
  desk: 'lender' | 'agency';
  organisation: { id: string; name: string; district: string | null } | null;
  path: 'scheme' | 'bank_loan';
  schemeId: string | null;
  receivedAt: Date;
  decidedAt: Date | null;
  rejection: { reason: string | null; note: string | null } | null;
  openRequests: RequestSummary[];
  figures: FileFigures;
}

export interface TimelineStep {
  id: number;
  type: FileEventType;
  at: Date;
  actorRole: FileEvent['actorRole'];
  requestId: string | null;
  details: FileEvent['details'];
}

export interface WaitingFile {
  fileId: string;
  applicationId: string;
  applicantId: string;
  status: LendingFileStatus;
  waitingOn: 'applicant' | 'officer' | 'admin';
  since: Date;
}

/** Reads where a sent file is, its steps and its figures; writes its steps. The contract is in docs/notes/phase4-contract.md. */
@Injectable()
export class FileStatusService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly bus: FileEventsBus,
  ) {}

  async latestOffer(fileId: string) {
    const [offer] = await this.db.select().from(bankOffers).where(eq(bankOffers.fileId, fileId)).orderBy(desc(bankOffers.id)).limit(1);
    return offer ? { ...offer, ...totals(offer.terms) } : null;
  }

  async fileFor(applicationId: string): Promise<FileSummary | null> {
    const [row] = await this.db
      .select({ file: lendingFiles, org: organisations })
      .from(lendingFiles)
      .leftJoin(organisations, eq(organisations.id, lendingFiles.organisationId))
      .where(eq(lendingFiles.applicationId, applicationId));
    if (!row) return null;
    const requests = await this.requests(row.file.id);
    const f = row.file;
    return {
      fileId: f.id,
      applicationId: f.applicationId,
      applicantId: f.applicantId,
      status: f.status,
      desk: f.desk,
      organisation: row.org ? { id: row.org.id, name: row.org.name, district: row.org.district } : null,
      path: f.path,
      schemeId: f.schemeId,
      receivedAt: f.receivedAt,
      decidedAt: f.decidedAt,
      rejection: f.status === 'rejected' ? { reason: f.rejectionReason, note: f.rejectionNote } : null,
      openRequests: requests.filter((r) => r.status === 'open'),
      figures: fileFigures(f, requests),
    };
  }

  /** Every step of the sent file, oldest first. Empty before the file is sent. */
  async timelineFor(applicationId: string): Promise<TimelineStep[]> {
    return this.db
      .select({ id: fileEvents.id, type: fileEvents.type, at: fileEvents.at, actorRole: fileEvents.actorRole, requestId: fileEvents.requestId, details: fileEvents.details })
      .from(fileEvents)
      .where(eq(fileEvents.applicationId, applicationId))
      .orderBy(asc(fileEvents.id));
  }

  async figuresFor(fileId: string, now = new Date()): Promise<FileFigures> {
    const [file] = await this.db.select().from(lendingFiles).where(eq(lendingFiles.id, fileId));
    if (!file) throw new Error('No such file');
    return fileFigures(file, await this.requests(fileId), now);
  }

  /** Open files whose last step is older than N days, with who has to act. For the agent's stuck-file checks. */
  async waitingFiles({ olderThanDays, now = new Date() }: { olderThanDays: number; now?: Date }): Promise<WaitingFile[]> {
    const finished: LendingFileStatus[] = ['rejected', 'offer_declined', 'loan_given', 'subsidy_released'];
    const rows = await this.db
      .select({ file: lendingFiles, last: max(fileEvents.at) })
      .from(lendingFiles)
      .leftJoin(fileEvents, eq(fileEvents.fileId, lendingFiles.id))
      .where(notInArray(lendingFiles.status, finished))
      .groupBy(lendingFiles.id);
    const cutoff = now.getTime() - olderThanDays * 24 * 60 * 60 * 1000;
    const out: WaitingFile[] = [];
    for (const { file, last } of rows) {
      const since = last ? new Date(last) : file.receivedAt;
      const who = waitingOn(file.status, file.desk);
      if (who && since.getTime() <= cutoff) out.push({ fileId: file.id, applicationId: file.applicationId, applicantId: file.applicantId, status: file.status, waitingOn: who, since });
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // Used by the lending services.

  requests(fileId: string): Promise<RequestSummary[]> {
    return this.db
      .select({
        id: fileRequests.id,
        round: fileRequests.round,
        kind: fileRequests.kind,
        documentKind: fileRequests.documentKind,
        note: fileRequests.note,
        status: fileRequests.status,
        askedAt: fileRequests.askedAt,
        answeredAt: fileRequests.answeredAt,
      })
      .from(fileRequests)
      .where(eq(fileRequests.fileId, fileId))
      .orderBy(asc(fileRequests.round), asc(fileRequests.askedAt), asc(fileRequests.id));
  }

  /** Writes steps inside the caller's transaction; publish them with `publish` once it has committed. */
  async write(tx: Tx | Database, events: NewFileEvent[]): Promise<FileEvent[]> {
    if (!events.length) return [];
    const rows = await tx
      .insert(fileEvents)
      .values(events.map((e) => ({ ...e, actorId: e.actorId ?? null, requestId: e.requestId ?? null, details: e.details ?? null })))
      .returning();
    return rows as FileEvent[];
  }

  publish(events: FileEvent[]) {
    return this.bus.publish(events);
  }

}
