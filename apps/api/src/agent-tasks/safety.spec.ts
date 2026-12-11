import { readFileSync } from 'node:fs';
import { Logger } from '@nestjs/common';
import { join } from 'node:path';
import type { AuditService } from '../audit/audit.service.js';
import type { Database } from '../db/database.js';
import { RecipientRefusedError, type SmsService } from '../sms/sms.service.js';
import { UnsafeSmsError } from '../sms/sms-safety.js';
import { AGENT_ACTIONS, AgentActionRefused, isAllowedAction } from './actions.js';
import { AgentActionsService } from './agent-actions.service.js';

beforeAll(() => Logger.overrideLogger(false));

function service(sms: Partial<SmsService> = {}) {
  const record = vi.fn().mockResolvedValue(undefined);
  // A database that fails the test if anything is written.
  const db = new Proxy({}, { get: () => () => { throw new Error('the database must not be touched'); } }) as unknown as Database;
  const actions = new AgentActionsService(db, sms as SmsService, { record } as unknown as AuditService);
  return { actions, record };
}

describe('Safety: the agent can only act within its rules', () => {
  it('the allow-list is exactly: keep its to-do list, text the applicant, alert a person', () => {
    expect([...AGENT_ACTIONS].sort()).toEqual(['alert.staff', 'sms.applicant', 'todo.close', 'todo.open', 'todo.step', 'todo.update']);
  });

  const forbidden = [
    'file.send', // never mark an application sent: only the applicant, after approving
    'file.approve', // never say yes for the applicant
    'file.share',
    'eligibility.change', // never change eligibility: the rules engine decides
    'facts.save',
    'scheme.edit',
    'decision.record', // never decide for the lender or agency
    'loan.give',
    'sms.send', // never free-form texts to any number
    'sms.any',
    'whatsapp.send',
    'email.send',
    'consent.give',
    'data.delete',
    '__proto__',
    'constructor',
    '',
  ];

  it.each(forbidden)('refuses "%s" and records the refusal', async (action) => {
    expect(isAllowedAction(action)).toBe(false);
    const { actions, record } = service();
    await expect(actions.perform({ action })).rejects.toBeInstanceOf(AgentActionRefused);
    expect(record).toHaveBeenCalledWith('agent.refused', expect.objectContaining({ details: expect.objectContaining({ why: 'not on the allow-list' }) }));
  });

  it('refuses a text to any phone but the applicant’s own', async () => {
    const sendToApplicant = vi.fn().mockRejectedValue(new RecipientRefusedError());
    const { actions, record } = service({ sendToApplicant });
    await expect(
      actions.perform({ action: 'sms.applicant', applicationId: 'x', taskId: 't', template: 'approval.remind', dedupeKey: 'k', now: new Date(), to: '+919999999999' }),
    ).rejects.toThrow(/recipient is not the applicant/);
    expect(record).toHaveBeenCalledWith('agent.refused', expect.anything());
  });

  it('refuses a text that carries a number or an amount', async () => {
    const sendToApplicant = vi.fn().mockRejectedValue(new UnsafeSmsError('long_number'));
    const { actions } = service({ sendToApplicant });
    await expect(actions.perform({ action: 'sms.applicant', applicationId: 'x', taskId: 't', template: 'approval.remind', dedupeKey: 'k', now: new Date() })).rejects.toThrow(
      /unsafe text: long_number/,
    );
  });

  it('only fixed templates: free text is refused before anything is sent', async () => {
    const sendToApplicant = vi.fn();
    const { actions } = service({ sendToApplicant });
    await expect(
      actions.perform({ action: 'sms.applicant', applicationId: 'x', taskId: 't', template: 'Your Aadhaar is 2345 6789 0123' as never, dedupeKey: 'k', now: new Date() }),
    ).rejects.toThrow(/unknown template/);
    expect(sendToApplicant).not.toHaveBeenCalled();
  });

  it('only alerts helpers or the officer’s desk, and steps only go forward', async () => {
    const { actions } = service();
    await expect(actions.perform({ action: 'alert.staff', applicationId: 'x', taskId: 't', audience: 'applicant_family' as never, now: new Date() })).rejects.toThrow(/unknown audience/);
    await expect(actions.perform({ action: 'todo.step', taskId: 't', from: 'escalated', to: 'open', now: new Date() })).rejects.toThrow(/forward/);
  });

  it('the agent’s own code never approves, sends, shares, decides or changes answers', () => {
    // The agent's working parts; the applicant's own "try the next option" endpoint (agent-tasks.service.ts) is not the agent.
    const files = ['agent-runner.service.ts', 'agent-actions.service.ts', 'state.ts', 'planner.ts', 'ladder.ts', 'next-option.ts', 'templates.ts'];
    for (const file of files) {
      const code = readFileSync(join(import.meta.dirname, file), 'utf8');
      expect(code, file).not.toMatch(/\.(send|approve|saveFacts|addLoan|removeLoan|saveUdyam|upload|remove|deliver|decide|choose|give|withdraw|updateApplication)\(/);
      expect(code, file).not.toMatch(/\b(profiles|schemeVersions|applicationApprovals|lendingFiles|fileRequests|fileEvents|consents|existingLoans)\b/);
    }
  });
});
