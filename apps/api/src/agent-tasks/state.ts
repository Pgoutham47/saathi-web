import { Injectable } from '@nestjs/common';
import { ApplicationFileService } from '../application-file/application-file.service.js';
import { DocumentsService } from '../documents/documents.service.js';
import type { Application } from '../interview/interview.repository.js';
import { InterviewRepository } from '../interview/interview.repository.js';
import { buildResults } from '../interview/results.js';
import { FileStatusService } from '../lending/file-status.service.js';
import { windowState } from '../schemes/engine.js';
import { SchemesService } from '../schemes/schemes.service.js';
import { istDate } from '../sms/quiet-hours.js';
import type { User } from '../users/user.js';
import { suggestNextOption } from './next-option.js';
import type { ApplicationSnapshot } from './planner.js';

/**
 * Reads where an application stands, for the agent. Read only: it uses the file's view (never approve or send), the
 * checklist, the sent file's status, and the rules engine's results (never changing answers or eligibility).
 */
@Injectable()
export class ApplicationStateReader {
  constructor(
    // Only read methods are called (view, checklist, fileFor, timelineFor, liveSchemes, getFacts, listLoans); a test
    // (safety.spec.ts) checks that the agent's code never calls approve, send, saveFacts or anything that writes.
    private readonly files: ApplicationFileService,
    private readonly documents: DocumentsService,
    private readonly lending: FileStatusService,
    private readonly schemes: SchemesService,
    private readonly interview: InterviewRepository,
  ) {}

  async snapshot(application: Application & { choice: NonNullable<Application['choice']> }, user: User, now: Date): Promise<ApplicationSnapshot> {
    const today = istDate(now);
    const sent = await this.lending.fileFor(application.id);
    if (sent) {
      const steps = (await this.lending.timelineFor(application.id)).filter((s) => s.type !== 'file.opened');
      const lastStepAt = steps.length ? steps[steps.length - 1].at : sent.receivedAt;
      const rejection = sent.status === 'rejected' ? { path: sent.path, schemeId: sent.schemeId, reason: sent.rejection?.reason ?? null } : null;
      return {
        file: null,
        window: null,
        lending: { fileId: sent.fileId, status: sent.status, desk: sent.desk, openRequestIds: sent.openRequests.map((r) => r.id), lastStepAt, rejection },
        suggestion: rejection ? await this.nextOption(user.id, rejection, today) : undefined,
      };
    }

    const [view, checklist, live] = await Promise.all([
      this.files.view(application.id, user),
      this.documents.checklist(application.id, application.choice, user.id),
      this.schemes.liveSchemes(),
    ]);
    const incomeRequired = checklist.state.some((s) => s.requirement.step === 'income' && s.requirement.required);
    const scheme = application.choice.path === 'scheme' ? live.find((s) => s.data.id === application.choice.schemeId) : undefined;
    let window: ApplicationSnapshot['window'] = null;
    if (scheme && scheme.data.window.kind === 'periodic' && scheme.data.window.opens) {
      window = { schemeId: scheme.data.id, opens: scheme.data.window.opens, state: windowState(scheme.data.window, today).state };
    }
    return {
      file: { missing: view.missing, incomeRequired, incomeAdded: view.incomeAdded, sent: !!view.sentAt },
      window,
      lending: null,
    };
  }

  /** The rules engine, re-run on the applicant's answers now, minus the rejected scheme. */
  async nextOption(userId: string, rejected: { path: 'scheme' | 'bank_loan'; schemeId: string | null; reason?: string | null }, today: string) {
    const [live, facts, loans] = await Promise.all([this.schemes.liveSchemes(), this.interview.getFacts(userId), this.interview.listLoans(userId)]);
    return suggestNextOption(buildResults(live, facts, loans, today), rejected);
  }
}
