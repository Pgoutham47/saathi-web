import type Anthropic from '@anthropic-ai/sdk';
import type { RequestSummary } from '../../lending/file-status.service.js';
import type { TeamQuestion } from '../types.js';
import { briefing, checkAdvice, ClaudeCoach, CoachFailedError, type Submitted } from './coach.js';
import { chooseCoach } from './never-give-up.module.js';
import { buildSituation, caseOf, requestIds, situationDigest, type SituationInput } from './situation.js';

const at = new Date('2026-12-10T05:00:00Z');
const request = (id: string, status: 'open' | 'answered', over: Partial<RequestSummary> = {}): RequestSummary => ({
  id, round: 1, kind: 'document', documentKind: 'business_proof', note: 'Shop licence from the panchayat, please.', status, askedAt: at, answeredAt: null, ...over,
});
const answered: TeamQuestion = { id: 'a1', question: { en: 'Do you have the licence?', local: '…' }, about: ['r1'], answer: 'Yes, at home', answeredAt: at.toISOString() };

function input(over: Partial<SituationInput> = {}): SituationInput {
  return {
    language: 'kn',
    file: { status: 'waiting_on_applicant', desk: 'lender', path: 'scheme', rejection: null },
    schemeName: 'PM MUDRA loan',
    requests: [request('u-old', 'answered', { round: 1, kind: 'question', documentKind: null }), request('u-1', 'open', { round: 2 }), request('u-2', 'open', { round: 2, kind: 'question', documentKind: null, note: 'Who buys from you?' })],
    timeline: [{ type: 'file.received', at }, { type: 'file.opened', at }, { type: 'request.asked', at }],
    snapshot: {
      data: {
        facts: { activity: 'Tailoring shop', loan_amount: 50000, district: 'kolar', phone: '9999999999', name: 'Lakshmi Ramesh' },
        loans: [{ lenderType: 'moneylender' }],
        income: { status: 'ready', trust: 'medium', monthlyIncome: 18000, weakestMonth: null, safeInstalment: 4000, safeLoanAmount: 90000 },
        incomeStory: { language: 'kn', summary: { en: 'Steady UPI income.', local: '…' }, points: [], concerns: [{ text: { en: 'One large credit in May.', local: '…' }, proof: [] }], answers: [], writtenAt: at.toISOString() },
      },
    },
    nextOption: null,
    questions: [answered],
    ...over,
  };
}

const rejected = (reason: string, nextOption: SituationInput['nextOption'] = null) =>
  input({ file: { status: 'rejected', desk: 'agency', path: 'scheme', rejection: { reason, note: 'Funds over for this year.' } }, requests: [], nextOption });

const UDYOGINI = { path: 'scheme' as const, schemeId: 'udyogini', status: 'eligible' as const, name: { en: 'Udyogini', kn: 'ಉದ್ಯೋಗಿನಿ', hi: 'उद्योगिनी' }, benefit: { en: 'A loan with subsidy', kn: '…', hi: '…' } };

function advice(over: Partial<Submitted> = {}): Submitted {
  return {
    headline_en: 'One more step and your file moves again.',
    headline_local: 'ಇನ್ನೊಂದು ಹೆಜ್ಜೆ.',
    requests: [
      { request_id: 'r1', meaning_en: 'Proof that your shop is real.', meaning_local: '…', bring_en: 'A photo of your shop licence.', bring_local: '…', where: 'reply' },
      { request_id: 'r2', meaning_en: 'Who your customers are.', meaning_local: '…', bring_en: 'Write who buys from you.', bring_local: '…', where: 'reply' },
    ],
    reason_en: null,
    reason_local: null,
    fixes: [],
    next_step_en: null,
    next_step_local: null,
    questions: [],
    ...over,
  };
}

const rejectedAdvice = (over: Partial<Submitted> = {}) =>
  advice({
    requests: [],
    reason_en: 'The scheme has no money left this year. This is not about you.',
    reason_local: '…',
    fixes: [{ text_en: 'Keep your papers ready.', text_local: '…', where: 'next_option' }],
    next_step_en: 'Udyogini may fit you. You can start it from the next option page.',
    next_step_local: '…',
    ...over,
  });

describe('the situation', () => {
  it('knows the two cases and nothing else', () => {
    expect(caseOf('waiting_on_applicant')).toBe('sent_back');
    expect(caseOf('rejected')).toBe('rejected');
    for (const s of ['received', 'reply_received', 'approved', 'loan_given', null] as const) expect(caseOf(s)).toBeNull();
  });

  it('numbers the open requests, keeps answered ones as context, and leaves out names, phones and the officer opening it', () => {
    const s = buildSituation(input());
    expect(s.case).toBe('sent_back');
    expect(s.sentTo).toBe('bank branch');
    expect(s.requests).toEqual([
      { id: 'r1', round: 2, kind: 'document', document: 'Shop licence, vending certificate or trade licence', note: 'Shop licence from the panchayat, please.' },
      { id: 'r2', round: 2, kind: 'question', document: null, note: 'Who buys from you?' },
    ]);
    expect(s.earlier).toEqual([{ round: 1, kind: 'question', document: null }]);
    expect(s.applied.facts).toEqual({ activity: 'Tailoring shop', loan_amount: 50000 });
    expect(s.applied.otherLoans).toEqual(['moneylender']);
    expect(s.steps.map((x) => x.type)).toEqual(['file.received', 'request.asked']);
    expect(s.incomeStory).toEqual({ summary: 'Steady UPI income.', concerns: ['One large credit in May.'] });
    expect(s.answers).toEqual([{ id: 'a1', question: 'Do you have the licence?', answer: 'Yes, at home' }]);
    expect(s.rejection).toBeNull();
    expect(s.nextOption).toBeNull();
    const text = briefing(s);
    expect(text).not.toMatch(/Lakshmi|9999999999|kolar/);
    expect(text).toContain('Kannada');
    expect([...requestIds(input().requests)]).toEqual([['r1', 'u-1'], ['r2', 'u-2']]);
  });

  it('after a no: the reason in plain words and the rules engine’s next option only', () => {
    const s = buildSituation(rejected('no_funds', UDYOGINI));
    expect(s.case).toBe('rejected');
    expect(s.sentTo).toBe('government scheme office');
    expect(s.rejection).toMatchObject({ reason: 'no_funds', note: 'Funds over for this year.' });
    expect(s.rejection!.meaning).toMatch(/not about the owner/);
    expect(s.nextOption).toEqual({ path: 'scheme', scheme: 'Udyogini', status: 'eligible', benefit: 'A loan with subsidy' });
    expect(briefing(s)).toContain("next_option from Saathi's rules engine");
    expect(buildSituation(rejected('nonsense')).rejection!.reason).toBe('other');
    // Requests still open when the officer said no are not things to do any more.
    expect(buildSituation({ ...rejected('documents'), requests: input().requests }).requests).toEqual([]);
    expect(briefing(buildSituation(rejected('existing_loans')))).toContain("next_option from Saathi's rules engine: none");
  });

  it('runs again when the case, a request, the rejection, the language or an answer changes; not when a request is answered', () => {
    const base = { status: 'waiting_on_applicant' as const, requests: [{ id: 'u-1' }], rejection: null, language: 'kn' as const, questions: [] as TeamQuestion[] };
    const d = situationDigest(base);
    expect(situationDigest({ ...base, requests: [{ id: 'u-1' }] })).toBe(d);
    expect(situationDigest({ ...base, requests: [{ id: 'u-1' }, { id: 'u-2' }] })).not.toBe(d);
    expect(situationDigest({ ...base, status: 'rejected', rejection: { reason: 'documents', note: null } })).not.toBe(d);
    expect(situationDigest({ ...base, language: 'en' })).not.toBe(d);
    expect(situationDigest({ ...base, questions: [answered] })).not.toBe(d);
    expect(situationDigest({ ...base, questions: [{ ...answered, answer: null }] })).toBe(d);
  });
});

describe('checking the advice', () => {
  const sentBack = buildSituation(input());
  const others = ['pmegp', 'PMEGP loan', 'pm-svanidhi', 'PM SVANidhi'];

  it('accepts good advice for both cases', () => {
    expect(checkAdvice(advice(), sentBack, others)).toEqual([]);
    expect(checkAdvice(rejectedAdvice(), buildSituation(rejected('no_funds', UDYOGINI)), others)).toEqual([]);
  });

  it('every open request explained once, no made-up ids, no rejection words on a sent-back file', () => {
    expect(checkAdvice(advice({ requests: [advice().requests[0]] }), sentBack, others).join(' ')).toMatch(/missing r2/);
    expect(checkAdvice(advice({ requests: [...advice().requests, { ...advice().requests[0], request_id: 'r9' }] }), sentBack, others).join(' ')).toMatch(/r9/);
    expect(checkAdvice(advice({ reason_en: 'x' }), sentBack, others).join(' ')).toMatch(/must be null/);
    expect(checkAdvice(advice({ questions: [{ question_en: 'Q?', question_local: '…', about: ['t12'] }] }), sentBack, others).join(' ')).toMatch(/not t12/);
  });

  it('a rejection needs a reason, a fix and a next step', () => {
    const s = buildSituation(rejected('documents'));
    const problems = checkAdvice(rejectedAdvice({ reason_en: null, fixes: [], next_step_en: null, requests: advice().requests }), s, others).join(' ');
    expect(problems).toMatch(/requests must be empty/);
    expect(problems).toMatch(/Explain the reason/);
    expect(problems).toMatch(/at least one/);
    expect(problems).toMatch(/next_step/);
  });

  it('no real banks, no other schemes, no promises, no rupee figures', () => {
    const s = buildSituation(rejected('no_funds', UDYOGINI));
    const check = (next: string) => checkAdvice(rejectedAdvice({ next_step_en: next }), s, others).join(' ');
    expect(check('Try Canara Bank instead.')).toMatch(/real banks/);
    expect(check('Try at SBI.')).toMatch(/real banks/);
    expect(check('Try PMEGP instead.')).toMatch(/other schemes/);
    expect(check('You will surely get it.')).toMatch(/promise/);
    expect(check('Ask for ₹30,000 this time.')).toMatch(/rupee/);
    expect(check('Ask for Rs 30000.')).toMatch(/rupee/);
    // A word that merely contains a name is not a mention.
    expect(check('Your subsidy will come by bank transfer.')).toBe('');
  });
});

describe('the agent on Claude', () => {
  function client(replies: object[]) {
    const create = vi.fn();
    for (const r of replies) create.mockResolvedValueOnce(r);
    return { create, client: { beta: { messages: { create } } } as unknown as Anthropic };
  }
  const use = (input: object, id = 'u1') => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name: 'submit_advice', input }] });

  it('sends the check’s problems back until the advice passes, with the settled request settings', async () => {
    const { create, client: c } = client([use(advice({ requests: [advice().requests[0]] })), use(advice(), 'u2')]);
    const result = await new ClaudeCoach(c).run(buildSituation(input()), []);
    expect(create).toHaveBeenCalledTimes(2);
    const first = create.mock.calls[0][0];
    expect(first).toMatchObject({ model: 'claude-opus-5-5', output_config: { effort: 'medium' }, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
    expect(first.tools[0].strict).toBe(true);
    expect(first.tool_choice).toBeUndefined();
    expect(first.system[0].cache_control).toEqual({ type: 'ephemeral' });
    expect(first.system[0].text).not.toContain('Kannada');
    const second = create.mock.calls[1][0];
    expect(second.messages.at(-1).content[0]).toMatchObject({ is_error: true, content: expect.stringMatching(/missing r2/) });
    expect(result.advice.requests.map((r) => r.requestId)).toEqual(['r1', 'r2']);
    expect(result.advice.headline).toEqual({ en: 'One more step and your file moves again.', local: 'ಇನ್ನೊಂದು ಹೆಜ್ಜೆ.' });
  });

  it('a refusal or no advice after a few rounds is a failure', async () => {
    await expect(new ClaudeCoach(client([{ stop_reason: 'refusal', content: [] }]).client).run(buildSituation(input()), [])).rejects.toBeInstanceOf(CoachFailedError);
    const talk = { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hello' }] };
    await expect(new ClaudeCoach(client(Array(5).fill(talk)).client).run(buildSituation(input()), [])).rejects.toThrow('too-many-rounds');
  });

  it('is off unless Claude is turned on', () => {
    expect(chooseCoach({ AGENT_MODE: 'scripted', ANTHROPIC_API_KEY: 'x' })).toBeNull();
    expect(chooseCoach({})).toBeNull();
    expect(chooseCoach({ AGENT_MODE: 'claude', ANTHROPIC_API_KEY: 'x' })).toBeInstanceOf(ClaudeCoach);
  });
});
