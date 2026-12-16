import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { requireRole } from '../auth/require-role.js';
import { redactAadhaar } from '../documents/aadhaar.js';
import { AuditService } from '../audit/audit.service.js';
import { ConsentService } from '../consent/consent.service.js';
import type { ApplicationChoice } from '../db/schema.js';
import { displayValue, FACT_BY_KEY, parseFactValue, type FactKey, type Facts } from '../profile/facts.js';
import { SchemesService } from '../schemes/schemes.service.js';
import type { User } from '../users/user.js';
import type { AgentEvent, AgentTools } from './agent/agent.js';
import { chatOn } from '../config/ai.js';
import { ClaudeAgent } from './agent/claude-agent.js';
import { ScriptedAgent } from './agent/scripted-agent.js';
import { InterviewRepository, type Application, type NewLoan } from './interview.repository.js';
import { interviewProgress, NOT_SURE, questionView } from './questions.js';
import { buildResults, resultsForAgent } from './results.js';

const LOANS_DONE = { en: 'That is all my loans.', kn: 'ನನ್ನ ಸಾಲಗಳು ಇಷ್ಟೇ.', hi: 'मेरे कर्ज़ इतने ही हैं।' };
const NOT_SURE_SAID = { en: 'Not sure', kn: 'ಖಚಿತವಿಲ್ಲ', hi: 'पक्का नहीं पता' };

/** Claude when the chat may use it (config/ai.ts); otherwise the scripted agent. Even then, only for owners who said yes to AI. */
function chooseAgent(): ClaudeAgent | null {
  return chatOn() ? new ClaudeAgent() : null;
}

/**
 * One application, from the first question to the applicant's choice.
 * Fixed code decides which question comes next (from the business and the scheme rules) and which schemes fit;
 * the agent only talks.
 */
@Injectable()
export class InterviewService {
  private readonly logger = new Logger(InterviewService.name);
  private readonly claude = chooseAgent();
  private readonly scripted = new ScriptedAgent();

  constructor(
    private readonly repo: InterviewRepository,
    private readonly schemes: SchemesService,
    private readonly consent: ConsentService,
    private readonly audit: AuditService,
  ) {}

  /** Claude for this owner: only when the chat may use it and the owner said yes to AI. Otherwise the scripted agent. */
  private async claudeFor(userId: string) {
    return this.claude && (await this.consent.aiAllowed(userId)) ? this.claude : null;
  }

  async current(user: User) {
    const application = await this.repo.openApplication(user.id);
    return application ? this.view(application, user) : null;
  }

  async start(user: User) {
    await this.requireConsent(user);
    const { application, created } = await this.repo.openOrCreateApplication(user.id);
    if (created) {
      await this.audit.record('application.started', { actorId: user.id, details: { applicationId: application.id } });
      await this.talk(application, user, { type: 'start' }, []);
    }
    return this.view((await this.repo.getApplication(application.id, user.id))!, user);
  }

  async get(id: string, user: User) {
    return this.view(await this.mine(id, user), user);
  }

  /** The applicant tapped or typed an answer to one question. */
  async answer(id: string, user: User, fact: string, raw: unknown, onText?: (soFar: string) => void) {
    const application = await this.mine(id, user);
    const def = FACT_BY_KEY.get(fact as FactKey);
    if (!def) throw new BadRequestException('Unknown question.');
    if (raw === NOT_SURE) return this.notSure(application, user, def.key, onText);
    const parsed = parseFactValue(def.key, raw);
    if (!parsed.ok) throw new BadRequestException(parsed.error);
    await this.repo.saveFacts(user.id, { [def.key]: parsed.value });
    await this.audit.record('answers.saved', { actorId: user.id, details: { applicationId: id, facts: def.key } });

    if (application.stage === 'interview') {
      const display = def.kind === 'loans' ? LOANS_DONE[user.language] : displayValue(def.key, parsed.value, user.language);
      // The tapped answer shows in the conversation as the applicant's own message (except the loans list, shown as a summary).
      await this.talk(application, user, { type: 'answered', question: def, display }, [{ role: 'applicant', text: display }], onText);
    }
    return this.view((await this.repo.getApplication(id, user.id))!, user);
  }

  /** "Not sure" to a question a scheme needs: not asked again; the scheme stays a "maybe" and the results still offer it. */
  private async notSure(application: Application, user: User, key: FactKey, onText?: (soFar: string) => void) {
    if (application.stage !== 'interview') throw new ConflictException('interview-finished');
    await this.skip(application, key);
    const def = FACT_BY_KEY.get(key)!;
    await this.talk((await this.repo.getApplication(application.id, user.id))!, user, { type: 'not_sure', question: def }, [
      { role: 'applicant', text: NOT_SURE_SAID[user.language] },
    ], onText);
    return this.view((await this.repo.getApplication(application.id, user.id))!, user);
  }

  private async skip(application: Application, key: FactKey) {
    if (FACT_BY_KEY.get(key)!.core) throw new BadRequestException('This question needs an answer.');
    if (application.skippedFacts.includes(key)) return;
    application.skippedFacts = [...application.skippedFacts, key];
    await this.repo.updateApplication(application.id, { skippedFacts: application.skippedFacts });
  }

  /** Where the interview stands: the scheme rules decide which questions are still worth asking. */
  private async progress(application: Application, facts: Facts) {
    const live = await this.schemes.liveSchemes();
    return interviewProgress(
      facts,
      live.map((s) => s.data),
      application.skippedFacts,
    );
  }

  /** The applicant typed a message to the agent. */
  async message(id: string, user: User, typed: string, onText?: (soFar: string) => void) {
    // An Aadhaar number typed into the chat is never stored or sent to the agent: only its last 4 digits.
    const text = redactAadhaar(typed);
    const application = await this.mine(id, user);
    await this.talk(application, user, { type: 'text', text }, [{ role: 'applicant', text }], onText);
    return this.view((await this.repo.getApplication(id, user.id))!, user);
  }

  async addLoan(id: string, user: User, loan: NewLoan) {
    await this.mine(id, user);
    await this.repo.addLoan(user.id, loan);
    await this.audit.record('loan.added', { actorId: user.id, details: { applicationId: id, lenderType: loan.lenderType } });
    return { loans: await this.repo.listLoans(user.id) };
  }

  async removeLoan(id: string, user: User, loanId: string) {
    await this.mine(id, user);
    if (!(await this.repo.removeLoan(user.id, loanId))) throw new NotFoundException('No such loan.');
    return { loans: await this.repo.listLoans(user.id) };
  }

  async results(id: string, user: User) {
    const application = await this.mine(id, user);
    const facts = await this.repo.getFacts(user.id);
    if (application.stage === 'interview' && (await this.progress(application, facts)).next) throw new ConflictException('interview-not-finished');
    const results = buildResults(await this.schemes.liveSchemes(), facts, await this.repo.listLoans(user.id));
    if (application.stage === 'interview') await this.repo.updateApplication(id, { stage: 'results' });
    await this.audit.record('schemes.checked', {
      actorId: user.id,
      details: {
        applicationId: id,
        eligible: results.schemes.filter((s) => s.status === 'eligible').length,
        maybe: results.schemes.filter((s) => s.status === 'maybe').length,
      },
    });
    return { application: { id, stage: application.stage === 'interview' ? 'results' : application.stage, choice: application.choice }, ...results };
  }

  /** The applicant picks a scheme (eligible or maybe) or the plain bank loan. */
  async choose(id: string, user: User, path: ApplicationChoice['path'], schemeId?: string) {
    const application = await this.mine(id, user);
    if (application.stage === 'interview') throw new ConflictException('interview-not-finished');
    // The bank or office already has the file for this choice; after a "no", the next option starts a new application.
    if (await this.repo.isSent(id)) throw new ConflictException('already-sent');
    let choice: ApplicationChoice = { path: 'bank_loan' };
    if (path === 'scheme') {
      if (!schemeId) throw new BadRequestException('Which scheme?');
      const facts = await this.repo.getFacts(user.id);
      const result = buildResults(await this.schemes.liveSchemes(), facts, []).schemes.find((s) => s.schemeId === schemeId);
      if (!result) throw new NotFoundException('No such scheme.');
      if (result.status === 'not_eligible') throw new ConflictException('scheme-not-eligible');
      choice = { path: 'scheme', schemeId, schemeVersionId: result.versionId, status: result.status };
    }
    await this.repo.updateApplication(id, { stage: 'chosen', choice });
    await this.audit.record('path.chosen', {
      actorId: user.id,
      details: { applicationId: id, path: choice.path, schemeId: choice.schemeId ?? null },
    });
    return this.view((await this.repo.getApplication(id, user.id))!, user);
  }

  // ---------------------------------------------------------------------------

  private async requireConsent(user: User) {
    // Only applicants (or a helper or leader acting for one) have applications: an officer must not file one to their own desk.
    requireRole(user, 'applicant');
    if (!(await this.consent.current(user.id))) throw new ForbiddenException('consent-required');
  }

  private async mine(id: string, user: User): Promise<Application> {
    await this.requireConsent(user);
    const application = await this.repo.getApplication(id, user.id);
    if (!application || application.closedAt) throw new NotFoundException('No such application.');
    return application;
  }

  private async view(application: Application, user: User) {
    const facts = await this.repo.getFacts(user.id);
    const progress = await this.progress(application, facts);
    const chosen = application.choice?.schemeId
      ? (await this.schemes.liveSchemes()).find((s) => s.data.id === application.choice!.schemeId)
      : undefined;
    return {
      application: {
        id: application.id,
        stage: application.stage,
        choice: application.choice,
        choiceName: chosen?.data.name ?? null,
        createdAt: application.createdAt,
      },
      agentMode: (await this.claudeFor(application.userId))?.mode ?? this.scripted.mode,
      messages: await this.repo.listMessages(application.id),
      question: application.stage === 'interview' && progress.next ? questionView(progress.next) : null,
      progress: { answered: progress.answered, left: progress.left },
      loans: await this.repo.listLoans(user.id),
    };
  }

  /**
   * Gets the agent's reply and stores both sides. A tap needs no language model while there is another question to ask,
   * so it is answered at once; Claude reads typed messages and explains the results. Falls back to the scripted agent if Claude fails.
   */
  private async talk(application: Application, user: User, event: AgentEvent, said: { role: 'applicant'; text: string }[], onText?: (soFar: string) => void) {
    const tools = this.toolsFor(application, user);
    const claude = await this.claudeFor(application.userId);
    const turn = { language: user.language, facts: await this.repo.getFacts(user.id), event, history: application.agentHistory, tools, onText };
    let reply;
    try {
      if (claude && (event.type === 'text' || !(await tools.status()).askNext)) reply = await claude.reply(turn);
      else {
        reply = await this.scripted.reply(turn);
        if (claude) reply = { ...reply, history: claude.note(turn.history, event, reply.text) };
      }
    } catch (error) {
      this.logger.warn(`Claude agent failed, using the scripted agent: ${error instanceof Error ? error.message : String(error)}`);
      reply = await this.scripted.reply(turn);
    }
    await this.repo.addMessages(application.id, [...said, { role: 'agent', text: reply.text }]);
    const facts = await this.repo.getFacts(user.id);
    const done = !(await this.progress(application, facts)).next;
    await this.repo.updateApplication(application.id, {
      agentHistory: reply.history,
      ...(done && application.stage === 'interview' ? { stage: 'results' as const } : {}),
    });
  }

  /** What the agent may do. Every call is checked and recorded here, not trusted. */
  private toolsFor(application: Application, user: User): AgentTools {
    return {
      saveAnswers: async (answers) => {
        const changes: Facts = {};
        const rejected: { fact: string; error: string }[] = [];
        const skipped: string[] = [];
        for (const { fact, value } of answers) {
          if (!FACT_BY_KEY.has(fact as FactKey)) {
            rejected.push({ fact, error: 'unknown fact' });
            continue;
          }
          if (value === NOT_SURE) {
            try {
              await this.skip(application, fact as FactKey);
              skipped.push(fact);
            } catch {
              rejected.push({ fact, error: 'this question needs an answer; not_sure is only for can_skip questions' });
            }
            continue;
          }
          const parsed = parseFactValue(fact as FactKey, value);
          if (parsed.ok) changes[fact as FactKey] = parsed.value;
          else rejected.push({ fact, error: parsed.error });
        }
        const saved = Object.keys(changes);
        if (saved.length) {
          await this.repo.saveFacts(user.id, changes);
          await this.audit.record('answers.saved', { actorId: user.id, details: { applicationId: application.id, facts: saved.join(','), by: 'agent' } });
        }
        return { saved, skipped, rejected };
      },
      addLoan: async (loan) => {
        if (!(loan.amount > 0) || !(loan.rateBasisPoints >= 0) || loan.rateBasisPoints > 100_00) {
          return { added: false, error: 'amount must be positive and the rate between 0 and 100%' };
        }
        await this.repo.addLoan(user.id, loan);
        await this.audit.record('loan.added', { actorId: user.id, details: { applicationId: application.id, lenderType: loan.lenderType, by: 'agent' } });
        return { added: true };
      },
      checkSchemes: async () => {
        const facts = await this.repo.getFacts(user.id);
        return resultsForAgent(buildResults(await this.schemes.liveSchemes(), facts, []));
      },
      status: async () => {
        const facts = await this.repo.getFacts(user.id);
        const { next } = await this.progress(application, facts);
        const answered = Object.fromEntries(
          Object.entries(facts).map(([k, v]) => [k, displayValue(k as FactKey, v, 'en')]),
        );
        return { language: user.language, answered, askNext: next, complete: !next };
      },
    };
  }
}
