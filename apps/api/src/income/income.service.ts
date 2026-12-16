import { createHash } from 'node:crypto';
import { ConflictException, ForbiddenException, Injectable, NotFoundException, PayloadTooLargeException, UnprocessableEntityException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { ConsentService } from '../consent/consent.service.js';
import type { INCOME_PHOTO_KINDS } from '../db/schema.js';
import { InterviewRepository } from '../interview/interview.repository.js';
import { yearlyCost } from '../interview/loan-cost.js';
import { UsersRepository } from '../users/users.repository.js';
import type { User } from '../users/user.js';
import { summarize, type IncomeSummary } from './analysis/summary.js';
import { IncomeChanges } from './income-changes.js';
import { IncomeRepository, type IncomeDocumentRow } from './income.repository.js';
import { SUPPORTED } from './parse/formats.js';
import { isPdf, readStatementFile } from './parse/read-file.js';
import { checkPdfSignature } from './pdf/signature.js';
import type { SignatureInfo } from './types.js';

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_DOCUMENTS = 30;

export interface UploadedFileData {
  buffer: Buffer;
  originalname: string;
  size: number;
}

export interface AddDocument {
  kind: 'statement' | 'photo';
  photoKind?: (typeof INCOME_PHOTO_KINDS)[number];
  /** Opens a password-locked PDF. Used once, never stored or logged. */
  password?: string;
  passbookLast4?: string;
}

/** What kind of picture a photo really is, from its first bytes (the browser's word is not trusted). */
function imageType(buf: Buffer): string | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  if (buf.subarray(4, 8).toString('latin1') === 'ftyp' && /hei[cx]|mif1|heim|heis/.test(buf.subarray(8, 12).toString('latin1'))) return 'image/heic';
  if (isPdf(buf)) return 'application/pdf';
  return null;
}

const cleanName = (name: string) => (name.replace(/[^\p{L}\p{N}._ -]/gu, '_').slice(-120) || 'file');

/** Proof of income: statements and photos in, an income summary with a trust level out. */
@Injectable()
export class IncomeService {
  constructor(
    private readonly repo: IncomeRepository,
    private readonly interview: InterviewRepository,
    private readonly users: UsersRepository,
    private readonly consent: ConsentService,
    private readonly audit: AuditService,
    private readonly changes: IncomeChanges,
  ) {}

  async view(applicationId: string, user: User) {
    await this.mine(applicationId, user);
    return this.build(applicationId, user);
  }

  /**
   * The income summary of an application, for other parts of Saathi (the application file, the lender's view).
   * Checks that the application belongs to `userId`.
   */
  async summaryFor(applicationId: string, userId: string): Promise<IncomeSummary> {
    const user = await this.users.findById(userId);
    const application = user && (await this.interview.getApplication(applicationId, userId));
    if (!user || !application) throw new NotFoundException('No such application.');
    const { summary } = await this.build(applicationId, user);
    return summary;
  }

  async expenses(applicationId: string, user: User, amount: number) {
    await this.mine(applicationId, user);
    if (await this.interview.isSent(applicationId)) throw new ConflictException('file-not-editable');
    await this.interview.updateApplication(applicationId, { monthlyExpenses: amount });
    return this.build(applicationId, user);
  }

  async add(applicationId: string, user: User, file: UploadedFileData | undefined, body: AddDocument) {
    await this.mine(applicationId, user);
    if (!file?.buffer?.length) throw new UnprocessableEntityException('no-file');
    if (file.size > MAX_FILE_BYTES) throw new PayloadTooLargeException('file-too-big');
    if ((await this.repo.list(applicationId)).length >= MAX_DOCUMENTS) throw new ConflictException('too-many-files');

    const buf = file.buffer;
    const base = {
      applicationId,
      userId: user.id,
      fileName: cleanName(file.originalname),
      size: buf.length,
      sha256: createHash('sha256').update(buf).digest('hex'),
      content: buf,
      passbookLast4: body.passbookLast4 ?? null,
    };

    let row: IncomeDocumentRow | null;
    if (body.kind === 'photo') {
      const mimeType = imageType(buf);
      if (!mimeType) throw new UnprocessableEntityException('not-a-photo');
      row = await this.repo.add({ ...base, kind: 'photo', photoKind: body.photoKind ?? 'other', status: 'stored', mimeType });
    } else {
      const read = await readStatementFile(buf, body.password || undefined);
      if (!read.ok) {
        // Nothing is kept from a file we can't use. The bank's name (no personal data) tells us what to add next.
        if (read.reason === 'unsupported') {
          await this.audit.record('income.unsupported', { actorId: user.id, details: { applicationId, institution: read.institution ?? null } });
        }
        throw new UnprocessableEntityException({
          message: read.reason === 'wrong_password' ? 'wrong-password' : read.reason === 'needs_password' ? 'needs-password' : read.reason,
          institution: 'institution' in read ? (read.institution ?? null) : null,
          hint: 'hint' in read ? (read.hint ?? null) : null,
        });
      }
      const pdf = isPdf(buf);
      const signature: SignatureInfo = pdf ? checkPdfSignature(buf) : { state: 'not_pdf' };
      row = await this.repo.add({
        ...base,
        kind: read.statement.source === 'bank' ? 'bank_statement' : 'upi_statement',
        status: 'read',
        mimeType: pdf ? 'application/pdf' : 'text/csv',
        format: read.statement.format,
        parsed: read.statement,
        signature,
      });
    }
    if (!row) throw new ConflictException('already-added');
    await this.audit.record('income.document-added', {
      actorId: user.id,
      details: { applicationId, documentId: row.id, kind: row.kind, format: row.format ?? null, signature: row.signature?.state ?? null },
    });
    const view = await this.build(applicationId, user);
    await this.audit.record('income.checked', {
      actorId: user.id,
      details: { applicationId, trust: view.summary.trust, documents: view.documents.length },
    });
    await this.changes.publish(applicationId);
    return { ...view, added: row.id };
  }

  async file(applicationId: string, user: User, id: string) {
    await this.mine(applicationId, user);
    const file = await this.repo.file(applicationId, id);
    if (!file) throw new NotFoundException('No such file.');
    return file;
  }

  async remove(applicationId: string, user: User, id: string) {
    await this.mine(applicationId, user);
    const removed = await this.repo.remove(applicationId, id);
    if (!removed) throw new NotFoundException('No such file.');
    await this.audit.record('income.document-removed', { actorId: user.id, details: { applicationId, documentId: id, kind: removed.kind } });
    await this.changes.publish(applicationId);
    return this.build(applicationId, user);
  }

  private async build(applicationId: string, user: User) {
    const [rows, loans, application] = await Promise.all([
      this.repo.list(applicationId), this.interview.listLoans(user.id), this.interview.getApplication(applicationId, user.id),
    ]);
    const existingLoanMonthlyCost = Math.round(loans.reduce((s, l) => s + yearlyCost(l), 0) / 12);
    const summary = summarize(rows, { applicantName: user.name, existingLoanMonthlyCost, monthlyExpenses: application?.monthlyExpenses });
    const documents = rows.map((d) => documentView(d, summary));
    return { application: { id: applicationId }, summary, documents, supported: SUPPORTED };
  }

  private async mine(applicationId: string, user: User) {
    if (!(await this.consent.current(user.id))) throw new ForbiddenException('consent-required');
    const application = await this.interview.getApplication(applicationId, user.id);
    if (!application || application.closedAt) throw new NotFoundException('No such application.');
    return application;
  }
}

/** One file as the applicant sees it: never the transactions or other people's details. */
function documentView(d: IncomeDocumentRow, summary: IncomeSummary) {
  const p = d.parsed;
  return {
    id: d.id,
    kind: d.kind,
    photoKind: d.photoKind,
    status: d.status,
    fileName: d.fileName,
    mimeType: d.mimeType,
    size: d.size,
    format: d.format,
    institution: p?.institution ?? null,
    holderName: p?.holderName ?? null,
    accountLast4: p?.accountLast4 ?? null,
    from: p?.from ?? null,
    to: p?.to ?? null,
    transactions: p?.txns.length ?? 0,
    signature: d.signature && { state: d.signature.state, signer: d.signature.signer ?? null, chain: d.signature.chain ?? null, problem: d.signature.problem ?? null },
    checks: summary.checks[d.id] ?? [],
    createdAt: d.createdAt,
  };
}
