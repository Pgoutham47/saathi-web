import { BadRequestException, ConflictException, Inject, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import type { DocumentKind } from '../db/schema.js';
import { InterviewRepository } from '../interview/interview.repository.js';
import { SchemesService } from '../schemes/schemes.service.js';
import type { User } from '../users/user.js';
import { maskedAadhaar } from './aadhaar.js';
import { ApplicationAccess } from './applicant.js';
import { checkDocument } from './check.js';
import { checklistState, missingRequired, requirementsFor } from './checklist.js';
import { DocumentsRepository, type DocumentRow } from './documents.repository.js';
import { checkFile, sniffType } from './file-check.js';
import { KIND_LABELS } from './kinds.js';
import { DOCUMENT_READER, NoReader, type DocumentReader, type ReadResult } from './reader/reader.js';
import { reasonText, type RejectionReason } from './reasons.js';
import { DocumentStorage, sha256 } from './storage.js';
import { ConsentService } from '../consent/consent.service.js';

/** Enough for every document of one application, with retries; stops runaway uploads. */
const MAX_DOCUMENTS = 60;

/** A document as the applicant sees it. Never the file, never a full Aadhaar number. */
export function documentView(d: DocumentRow, applicantName: string | null) {
  const values = d.reasonValues ?? {};
  const label = (k?: string) => (k && k in KIND_LABELS ? KIND_LABELS[k as DocumentKind] : KIND_LABELS.other);
  return {
    id: d.id,
    kind: d.kind,
    kindLabel: KIND_LABELS[d.kind],
    status: d.status,
    reason: d.reason
      ? reasonText(d.reason as RejectionReason, { found: values.found && d.reason === 'wrong_type' ? label(values.found) : (values.found ?? ''), expected: label(values.expected), name: applicantName ?? '' })
      : null,
    aadhaar: d.aadhaarLast4 ? maskedAadhaar(d.aadhaarLast4) : null,
    nameCheck: d.nameCheck,
    checkedBy: d.readBy,
    createdAt: d.createdAt,
  };
}

/** The document checklist for the chosen path, uploads and their checks. */
@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);
  private readonly reader: DocumentReader;

  constructor(
    private readonly repo: DocumentsRepository,
    private readonly storage: DocumentStorage,
    private readonly access: ApplicationAccess,
    private readonly interview: InterviewRepository,
    private readonly schemes: SchemesService,
    private readonly audit: AuditService,
    private readonly consent: ConsentService,
    @Optional() @Inject(DOCUMENT_READER) reader?: DocumentReader | null,
  ) {
    this.reader = reader ?? new NoReader();
  }

  async list(id: string, user: User) {
    const application = await this.access.chosen(id, user);
    return this.view(application.id, application.choice, user);
  }

  /** The checklist state, for the application file. */
  async checklist(applicationId: string, choice: NonNullable<Parameters<typeof requirementsFor>[0]>, userId: string) {
    const facts = await this.interview.getFacts(userId);
    const scheme = choice.schemeId ? (await this.schemes.liveSchemes()).find((s) => s.data.id === choice.schemeId) : undefined;
    const docs = await this.repo.list(applicationId);
    const state = checklistState(requirementsFor(choice, facts, scheme?.data.documents), docs);
    return { docs, state, missing: missingRequired(state) };
  }

  async upload(id: string, user: User, kind: DocumentKind, file: Buffer, { masked = false }: { masked?: boolean } = {}) {
    const application = await this.access.chosen(id, user);
    if (!user.name?.trim()) throw new ConflictException('name-required');
    // UIDAI and RBI: a stored copy of an Aadhaar shows only the last 4 digits. The phone covers the rest before sending.
    if (kind === 'aadhaar' && !masked && sniffType(file)?.startsWith('image/')) throw new BadRequestException('aadhaar-mask-required');
    const existing = await this.repo.list(application.id);
    if (existing.length >= MAX_DOCUMENTS) throw new ConflictException('too-many-documents');

    const hash = sha256(file);
    if (existing.some((d) => d.sha256 === hash && d.status === 'accepted')) {
      return { accepted: false, reason: reasonText('duplicate'), ...(await this.view(application.id, application.choice, user)) };
    }

    // Read the document only if the file itself is usable (and an Aadhaar copy only as a covered photo).
    let read: ReadResult | null | 'failed' = null;
    let readBy: 'claude' | 'none' = 'none';
    const fileType = checkFile(file);
    // The photo goes to Claude (Anthropic, USA) only if the owner said yes to AI; otherwise only the file checks run.
    const readerOn = this.reader.mode !== 'none' && (await this.consent.aiAllowed(application.userId));
    if (!fileType.problem && readerOn && !(kind === 'aadhaar' && fileType.type === 'application/pdf')) {
      try {
        read = (await this.reader.read(file, fileType.type, kind)) ?? 'failed';
        readBy = read === 'failed' ? 'none' : this.reader.mode;
      } catch (error) {
        // Fails closed: an unchecked document is not accepted as checked; the person tries again. Never log what was read.
        this.logger.warn(`Document reading failed: ${error instanceof Error ? error.name : 'error'}`);
        read = 'failed';
      }
    }
    const outcome = checkDocument(file, kind, read, user.name);
    read = null;

    const base = { applicationId: application.id, userId: user.id, kind, sha256: hash, size: file.length, readBy };
    let saved: DocumentRow;
    if (outcome.accepted) {
      const storageKey = await this.storage.put(file);
      let inserted = false;
      try {
        const result = await this.repo.addAccepted({ ...base, status: 'accepted', storageKey, mimeType: outcome.type, aadhaarLast4: outcome.aadhaarLast4, nameCheck: readBy === 'none' ? 'not_checked' : outcome.nameCheck });
        inserted = result.inserted;
        saved = result.document;
      } finally {
        if (!inserted) await this.storage.remove(storageKey);
      }
      if (!inserted) return { accepted: false, reason: reasonText('duplicate'), ...(await this.view(id, application.choice, user)) };
    } else {
      // A rejected file is not kept: only what kind it was and why.
      saved = await this.repo.add({ ...base, status: 'rejected', mimeType: outcome.type ?? 'unknown', reason: outcome.reason, reasonValues: outcome.values ?? null });
    }
    await this.audit.record('document.checked', {
      actorId: user.id,
      details: { applicationId: application.id, kind, accepted: outcome.accepted, reason: outcome.accepted ? null : outcome.reason, checkedBy: readBy },
    });
    const document = documentView(saved, user.name);
    return { accepted: outcome.accepted, reason: document.reason, document, ...(await this.view(application.id, application.choice, user)) };
  }

  async reuse(id: string, user: User, documentId: string) {
    const application = await this.access.chosen(id, user);
    if (await this.interview.isSent(id)) throw new ConflictException('already-sent');
    const { state } = await this.checklist(id, application.choice, user.id);
    const source = (await this.repo.fromRejectedFiles(user.id)).find((d) => d.id === documentId);
    if (!source?.storageKey || source.kind === 'other' || !state.some((s) => s.status !== 'done' && s.requirement.kinds.includes(source.kind))) {
      throw new ConflictException('document-not-needed');
    }
    return this.upload(id, user, source.kind, await this.storage.get(source.storageKey), { masked: source.kind === 'aadhaar' });
  }

  async remove(id: string, user: User, documentId: string) {
    const application = await this.access.chosen(id, user);
    const row = await this.repo.remove(application.id, documentId);
    if (!row) throw new NotFoundException('No such document.');
    if (row.storageKey) await this.storage.remove(row.storageKey);
    await this.audit.record('document.removed', { actorId: user.id, details: { applicationId: application.id, kind: row.kind } });
    return this.view(application.id, application.choice, user);
  }

  /** Delete my data: the files first, then the rows. */
  async eraseFor(userId: string) {
    for (const key of await this.repo.eraseFor(userId)) await this.storage.remove(key);
  }

  private async view(applicationId: string, choice: NonNullable<Parameters<typeof requirementsFor>[0]>, user: User) {
    const { docs, state, missing } = await this.checklist(applicationId, choice, user.id);
    const previous = await this.repo.fromRejectedFiles(user.id);
    return {
      name: user.name,
      checkedBy: this.reader.mode !== 'none' && (await this.consent.aiAllowed(user.id)) ? this.reader.mode : ('none' as const),
      choice,
      checklist: state.map((s) => ({
        id: s.requirement.id,
        label: s.requirement.label,
        hint: s.requirement.hint ?? null,
        required: s.requirement.required,
        status: s.status,
        kinds: s.requirement.kinds.map((k) => ({ kind: k, label: KIND_LABELS[k] })),
        accepted: s.accepted.map((d) => documentView(d, user.name)),
        reusable: s.status === 'done' ? [] : previous.filter((d) => d.kind !== 'other' && s.requirement.kinds.includes(d.kind))
          .map((d) => ({ id: d.id, label: KIND_LABELS[d.kind], addedAt: d.createdAt })),
        lastRejected: s.lastRejected ? documentView(s.lastRejected, user.name) : null,
      })),
      documents: docs.map((d) => documentView(d, user.name)),
      missing,
      complete: missing.length === 0,
    };
  }
}
