import type Anthropic from '@anthropic-ai/sdk';
import { escapeNumbers } from './numbers.js';
import { briefing, checkPlan, ClaudePlanner, PlannerFailedError, type EscapeBrief } from './planner.js';

const numbers = escapeNumbers({
  loans: [
    { id: 'L-ml', lenderType: 'moneylender', amount: 50_000, rateBasisPoints: 300, ratePeriod: 'month' },
    { id: 'L-shg', lenderType: 'shg', amount: 20_000, rateBasisPoints: 100, ratePeriod: 'month' },
  ],
  loanAmount: 100_000,
  loanPurpose: 'stock',
  path: 'scheme',
  schemeId: 'mudra',
  safeInstalment: 5800,
  weakestMonth: { month: '2026-08', income: 29_400 },
});

const brief: EscapeBrief = {
  language: 'kn',
  numbers,
  loanPurpose: 'stock',
  path: 'scheme',
  schemeId: 'mudra',
  weakestMonth: { month: '2026-08', income: 29_400 },
  answers: [{ id: 'a1', question: 'Did you take this loan to buy stock?', answer: 'No, for my daughter’s wedding' }],
};

const good = {
  summary_en: 'The moneylender loan costs ₹18,000 a year at 36%. The same money at the example rate of 12% would cost ₹6,000.',
  summary_local: 'ಬಡ್ಡಿ ಸಾಲಕ್ಕೆ ವರ್ಷಕ್ಕೆ ₹18,000 ಖರ್ಚು.',
  steps: [
    { text_en: 'Use the new loan for stock, as planned.', text_local: 'ಹೊಸ ಸಾಲ ಸರಕಿಗೆ ಮಾತ್ರ.', loans: [] },
    { text_en: 'Put the ₹2,478 left each month towards the moneylender.', text_local: 'ಪ್ರತಿ ತಿಂಗಳು ₹2,478 ಬಡ್ಡಿಯವರಿಗೆ.', loans: ['l1'] },
  ],
  risks: [{ text_en: 'Get your gold back and a written note when you finish paying.', text_local: '…', loans: ['l1'] }],
  questions: [{ question_en: 'Does the moneylender hold your gold or papers?', question_local: '…', about: ['l1'] }],
};

describe('the briefing', () => {
  it('gives the fixed numbers, the language, the purpose and earlier answers', () => {
    const text = briefing(brief);
    expect(text).toContain("Owner's language: Kannada");
    expect(text).toContain('government scheme (mudra)');
    expect(text).toContain('purpose_is_repay: false');
    expect(text).toContain('"ref":"l1","lender":"moneylender"');
    expect(text).toContain('"carry":"yes"');
    expect(text).toContain('daughter’s wedding');
    // Loan ids stay in Saathi: only refs go out.
    expect(text).not.toContain('L-ml');
  });
});

describe('checking a plan', () => {
  it('accepts a plan that quotes the given numbers and cites real loans', () => {
    expect(checkPlan(good, brief)).toEqual([]);
  });

  it('sends back made-up numbers and unknown loans', () => {
    const made = { ...good, summary_en: 'You would save ₹15,000 a year at 9%.' };
    const problems = checkPlan(made, brief).join(' ');
    expect(problems).toContain('₹15,000');
    expect(problems).toContain('9%');
    expect(checkPlan({ ...good, risks: [{ ...good.risks[0], loans: ['l7'] }] }, brief).join(' ')).toContain('l7');
    // Made-up figures in the owner's language are caught too.
    expect(checkPlan({ ...good, summary_local: '₹1,23,456 ಉಳಿತಾಯ' }, brief).join(' ')).toContain('₹1,23,456');
    // Indian grouping is read right: ₹1,00,000 is the loan asked for.
    expect(checkPlan({ ...good, summary_local: '₹1,00,000 ಸಾಲ' }, brief)).toEqual([]);
  });

  it('keeps loan refs out of the text the owner reads', () => {
    const shown = { ...good, risks: [{ ...good.risks[0], text_en: 'We cannot tell how soon l1 can be cleared.' }] };
    expect(checkPlan(shown, brief).join(' ')).toContain("can't see loan refs (l1)");
  });

  it('never lets the plan say to repay the moneylender with the new loan', () => {
    for (const text of ['Use the new loan to repay the moneylender.', 'Pay off the moneylender with the MUDRA loan.', 'Clear the debt using the scheme money.']) {
      expect(checkPlan({ ...good, steps: [good.steps[0], { ...good.steps[1], text_en: text }] }, brief).join(' ')).toContain('Never tell the owner');
    }
    // Repaying from what the business earns is the plan, and is fine.
    expect(checkPlan({ ...good, steps: [good.steps[0], { ...good.steps[1], text_en: 'Repay the moneylender from your sales each month.' }] }, brief)).toEqual([]);
  });

  it('wants 2 to 5 steps and at most 3 questions', () => {
    expect(checkPlan({ ...good, steps: [good.steps[0]] }, brief).join(' ')).toContain('2 to 5 steps');
    expect(checkPlan({ ...good, questions: Array(4).fill(good.questions[0]) }, brief).join(' ')).toContain('3 questions');
  });
});

describe('ClaudePlanner', () => {
  function fakeClient(responses: unknown[]) {
    const create = vi.fn();
    for (const r of responses) create.mockResolvedValueOnce(r);
    return { client: { beta: { messages: { create } } } as unknown as Anthropic, create };
  }

  it('fixes a rejected plan and hands back the words, never the numbers', async () => {
    const { client, create } = fakeClient([
      { stop_reason: 'tool_use', content: [{ type: 'thinking', thinking: '', signature: 'sig' }, { type: 'tool_use', id: 'u1', name: 'submit_plan', input: { ...good, summary_en: 'Save ₹99 now.' } }] },
      { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'u2', name: 'submit_plan', input: good }] },
    ]);
    const result = await new ClaudePlanner(client).run(brief);
    expect(result.plan.summary).toEqual({ en: good.summary_en, local: good.summary_local });
    expect(result.plan.steps[1]).toEqual({ text: { en: good.steps[1].text_en, local: good.steps[1].text_local }, loans: ['l1'] });
    expect(result.plan).not.toHaveProperty('numbers');
    expect(result.questions).toEqual([{ question: { en: good.questions[0].question_en, local: '…' }, about: ['l1'] }]);

    const second = create.mock.calls[1][0];
    expect(second).toMatchObject({ model: 'claude-opus-5-5', output_config: { effort: 'medium' }, fallbacks: 'default', betas: ['server-side-fallback-2026-07-01'] });
    expect(second.tools[0].strict).toBe(true);
    expect(second.tool_choice).toBeUndefined();
    expect(second.system[0].cache_control).toEqual({ type: 'ephemeral' });
    expect(second.system[0].text).toContain('Never tell the owner to use the new loan');
    expect(second.system[0].text).not.toContain('Kannada');
    expect(second.messages[0].content).toContain("Owner's language: Kannada");
    expect(second.messages[1].content[0]).toMatchObject({ type: 'thinking', signature: 'sig' });
    expect(second.messages[2].content[0]).toMatchObject({ is_error: true });
    expect(second.messages[2].content[0].content).toContain('₹99');
  });

  it('asks again when it ends without a plan, and gives up on a refusal', async () => {
    const { client, create } = fakeClient([
      { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Thinking aloud' }] },
      { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'u1', name: 'submit_plan', input: good }] },
    ]);
    await new ClaudePlanner(client).run(brief);
    expect(create.mock.calls[1][0].messages.at(-1).content).toContain('submit_plan');

    const refused = fakeClient([{ stop_reason: 'refusal', content: [] }]);
    await expect(new ClaudePlanner(refused.client).run(brief)).rejects.toThrow(PlannerFailedError);
  });
});
