import type Anthropic from '@anthropic-ai/sdk';
import { testPng } from '../../../test/support/documents.js';
import { ClaudeDocumentReader } from './claude-reader.js';

/** A stand-in client: no network, no cost. */
function fakeClient(reply: { parsed_output: unknown; stop_reason: string }) {
  const parse = vi.fn(async (_params: Record<string, unknown>) => reply);
  return { client: { messages: { parse } } as unknown as Anthropic, parse };
}

describe('The Claude document reader', () => {
  it('asks for a structured report (no forced tool call, which this model refuses) and maps it', async () => {
    const { client, parse } = fakeClient({
      parsed_output: { readable: true, kind: 'aadhaar', name: 'Lakshmi Ramesh', aadhaar_number: 'XXXXXXXX0123' },
      stop_reason: 'end_turn',
    });
    const read = await new ClaudeDocumentReader(client).read(testPng(640, 480), 'image/png', 'aadhaar');
    expect(read).toEqual({ readable: true, kind: 'aadhaar', name: 'Lakshmi Ramesh', aadhaarNumber: 'XXXXXXXX0123' });
    const params = parse.mock.calls[0][0];
    expect(params).not.toHaveProperty('tool_choice');
    expect(params).toMatchObject({ model: 'claude-opus-5-5', output_config: { effort: 'low', format: expect.anything() } });
  });

  it('returns nothing on a refusal or a cut-off reply, so the check fails closed', async () => {
    for (const reply of [
      { parsed_output: null, stop_reason: 'refusal' },
      { parsed_output: null, stop_reason: 'max_tokens' },
    ]) {
      expect(await new ClaudeDocumentReader(fakeClient(reply).client).read(testPng(640, 480), 'image/png', 'pan')).toBeNull();
    }
  });
});
