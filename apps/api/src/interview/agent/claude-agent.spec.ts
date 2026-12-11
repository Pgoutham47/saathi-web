import type Anthropic from '@anthropic-ai/sdk';
import { factDef } from '../../profile/facts.js';
import type { AgentTools } from './agent.js';
import { AgentUnavailableError, ClaudeAgent, plainText } from './claude-agent.js';

function fakeClient(responses: unknown[]) {
  const create = vi.fn();
  for (const r of responses) create.mockResolvedValueOnce(r);
  return { client: { beta: { messages: { create } } } as unknown as Anthropic, create };
}

function tools(): AgentTools & { saved: unknown[] } {
  const saved: unknown[] = [];
  return {
    saved,
    saveAnswers: vi.fn(async (answers: { fact: string; value: unknown }[]) => {
      saved.push(...answers);
      return { saved: answers.map((a) => a.fact), skipped: [], rejected: [] };
    }),
    addLoan: vi.fn(async () => ({ added: true })),
    checkSchemes: vi.fn(async () => ({ schemes: [] })),
    status: vi.fn(async () => ({ language: 'kn' as const, answered: {}, askNext: factDef('business_stage'), complete: false })),
  };
}

describe('ClaudeAgent', () => {
  it('saves what the applicant said through the tool, then replies', async () => {
    const { client, create } = fakeClient([
      {
        stop_reason: 'tool_use',
        content: [
          { type: 'thinking', thinking: '…', signature: 'sig' },
          { type: 'tool_use', id: 'tu_1', name: 'save_answers', input: { answers: [{ fact: 'activity_sector', value: 'services' }] } },
        ],
      },
      { stop_reason: 'end_turn', content: [{ type: 'text', text: 'ಧನ್ಯವಾದ. ನಿಮ್ಮ ವ್ಯಾಪಾರ ಈಗಾಗಲೇ ನಡೆಯುತ್ತಿದೆಯೇ?' }] },
    ]);
    const t = tools();
    const reply = await new ClaudeAgent(client).reply({ language: 'kn', facts: {}, event: { type: 'text', text: 'ನಾನು ದರ್ಜಿ' }, history: [], tools: t });

    expect(reply.text).toContain('ಧನ್ಯವಾದ');
    expect(t.saved).toEqual([{ fact: 'activity_sector', value: 'services' }]);
    const second = create.mock.calls[1][0];
    // The applicant's words are wrapped as information; a status message follows every user turn; the
    // assistant turn (thinking included) is passed back unchanged; the system prompt is cached.
    expect(second.messages[0]).toEqual({ role: 'user', content: '<applicant_message>ನಾನು ದರ್ಜಿ</applicant_message>' });
    expect(second.messages[1].role).toBe('system');
    expect(second.messages[2].content[0]).toMatchObject({ type: 'thinking', signature: 'sig' });
    expect(second.messages[3].content[0]).toMatchObject({ type: 'tool_result', tool_use_id: 'tu_1' });
    expect(second.messages.at(-1).role).toBe('system');
    expect(second.system[0].cache_control).toEqual({ type: 'ephemeral' });
    expect(second).toMatchObject({ model: 'claude-opus-5-5', output_config: { effort: 'low' }, fallbacks: 'default' });
    expect(second.thinking).toBeUndefined();
    expect(reply.history.at(-1)).toMatchObject({ role: 'assistant' });
  });

  it('passes the words on as they are written, without markdown marks', async () => {
    const final = { stop_reason: 'end_turn', content: [{ type: 'text', text: '**Mudra** may fit.' }] };
    const listeners: ((delta: string) => void)[] = [];
    const stream = vi.fn(() => ({
      on: (_event: string, listener: (delta: string) => void) => listeners.push(listener),
      finalMessage: async () => {
        for (const delta of ['**Mud', 'ra** may', ' fit.']) listeners.forEach((l) => l(delta));
        return final;
      },
    }));
    const seen: string[] = [];
    const client = { beta: { messages: { stream } } } as unknown as Anthropic;
    const reply = await new ClaudeAgent(client).reply({ language: 'en', facts: {}, event: { type: 'text', text: 'hi' }, history: [], tools: tools(), onText: (t) => seen.push(t) });

    expect(seen).toEqual(['**Mud', 'Mudra may', 'Mudra may fit.']);
    expect(reply.text).toBe('Mudra may fit.');
  });

  it('after the last tapped answer, sends the results along instead of waiting to be asked for them', async () => {
    const { client, create } = fakeClient([{ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Mudra may fit.' }] }]);
    const t = tools();
    t.status = async () => ({ language: 'en', answered: {}, askNext: null, complete: true });
    await new ClaudeAgent(client).reply({ language: 'en', facts: {}, event: { type: 'answered', question: factDef('business_stage'), display: 'Already running' }, history: [], tools: t });

    expect(t.checkSchemes).toHaveBeenCalledOnce();
    expect(create.mock.calls[0][0].messages.at(-1).content).toContain('check_schemes results');
  });

  it('a refusal or an empty reply hands over to the scripted agent', async () => {
    const refusal = fakeClient([{ stop_reason: 'refusal', content: [] }]);
    await expect(
      new ClaudeAgent(refusal.client).reply({ language: 'en', facts: {}, event: { type: 'start' }, history: [], tools: tools() }),
    ).rejects.toBeInstanceOf(AgentUnavailableError);
    const empty = fakeClient([{ stop_reason: 'max_tokens', content: [{ type: 'thinking', thinking: '…', signature: 's' }] }]);
    await expect(
      new ClaudeAgent(empty.client).reply({ language: 'en', facts: {}, event: { type: 'start' }, history: [], tools: tools() }),
    ).rejects.toBeInstanceOf(AgentUnavailableError);
  });

  it('shows plain text: bold and heading marks that slip through are removed', async () => {
    const { client } = fakeClient([{ stop_reason: 'end_turn', content: [{ type: 'text', text: '## ಫಲಿತಾಂಶ\n**ಮುದ್ರಾ ಸಾಲ**ಕ್ಕೆ ನೀವು ಅರ್ಹರು. __PM Vishwakarma__ may fit.' }] }]);
    const reply = await new ClaudeAgent(client).reply({ language: 'kn', facts: {}, event: { type: 'start' }, history: [], tools: tools() });
    expect(reply.text).toBe('ಫಲಿತಾಂಶ\nಮುದ್ರಾ ಸಾಲಕ್ಕೆ ನೀವು ಅರ್ಹರು. PM Vishwakarma may fit.');
    // Ordinary text is left alone: a lone star, an amount, a list.
    expect(plainText('5 * 2 = ₹10\n- MUDRA')).toBe('5 * 2 = ₹10\n- MUDRA');
  });
});
