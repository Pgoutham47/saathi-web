import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Like agent-tasks/safety.spec.ts: the never give up agent advises only. It reads the file, its steps and the rules
// engine; the one thing it writes is its own report row.
const FILES = ['coach.ts', 'situation.ts', 'never-give-up.service.ts', 'never-give-up.controller.ts', 'never-give-up.module.ts'];
const code = (file: string) => readFileSync(join(import.meta.dirname, file), 'utf8');

describe('Safety: the never give up agent only advises', () => {
  it.each(FILES)('%s never approves, sends, replies, decides, or changes answers or eligibility', (file) => {
    const text = code(file);
    expect(text).not.toMatch(/\.(send|approve|saveFacts|addLoan|removeLoan|saveUdyam|upload|remove|deliver|decide|choose|give|withdraw|updateApplication|reply|respondToOffer|repaymentConsent|startNextOption|ask|publish|write|perform|sendToApplicant)\(/);
    // Not the services that act: the applicant's replies, the desk, the file, the agent's actions, SMS.
    expect(text).not.toMatch(/\b(ApplicantStatusService|LendingService|ApplicationFileService|AgentActionsService|AgentTasksService|SmsService)\b/);
    // No other table is written, and nothing is deleted.
    expect(text).not.toMatch(/\bdb\s*\.\s*(delete|transaction|execute)\(/);
    for (const [, table] of text.matchAll(/\.(?:insert|update)\(\s*([\w.]+)\s*\)/g)) expect(table, file).toBe('teamReports');
  });

  it('the next option comes from the rules engine, never from Claude', () => {
    const service = code('never-give-up.service.ts');
    expect(service).toMatch(/suggestNextOption\(buildResults\(/);
    expect(service).toMatch(/nextOption: nextOption \? \{ \.\.\.nextOption, words: /);
    // Claude's one tool hands in words; it has no field for a scheme, a lender or an amount.
    const coach = code('coach.ts');
    expect(coach.match(/name: '(\w+)'/g)).toEqual(["name: 'submit_advice'"]);
    expect(coach).not.toMatch(/\b(scheme_id|scheme_name|lender_\w+|amount_\w+|loan_amount)\b/);
  });
});
