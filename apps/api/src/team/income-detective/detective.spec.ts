import type Anthropic from '@anthropic-ai/sdk';
import { canaraCsv, tailorFixture, TAILOR } from '../../../test/support/income-fixtures.js';
import { summarize } from '../../income/analysis/summary.js';
import type { IncomeDocumentRow } from '../../income/income.repository.js';
import { readStatementFile } from '../../income/parse/read-file.js';
import type { ParsedStatement } from '../../income/types.js';
import type { TeamQuestion } from '../types.js';
import { briefing, checkReport, ClaudeDetective, DetectiveFailedError } from './detective.js';
import { buildEvidence, describeCited, findTxns, inputDigest, knownIds, type EvidencePack } from './evidence.js';

async function statement(id = 'd1', sha256 = 'aaa'): Promise<IncomeDocumentRow> {
  const read = await readStatementFile(canaraCsv(tailorFixture()));
  if (!read.ok) throw new Error('fixture did not read');
  const parsed: ParsedStatement = { ...read.statement, accountLast4: TAILOR.last4 };
  return {
    id, applicationId: 'app', userId: 'u', kind: 'bank_statement', photoKind: null, status: 'read', fileName: 'canara.csv', mimeType: 'text/csv',
    size: 1, sha256, format: read.statement.format, parsed, signature: { state: 'not_pdf' }, passbookLast4: TAILOR.last4, createdAt: new Date(),
  } as IncomeDocumentRow;
}

const photo = (id = 'd2', mimeType = 'image/png'): IncomeDocumentRow =>
  ({ id, applicationId: 'app', userId: 'u', kind: 'photo', photoKind: 'shg_book', status: 'stored', fileName: 'book.png', mimeType, size: 1, sha256: 'bbb', format: null, parsed: null, signature: null, passbookLast4: null, createdAt: new Date() }) as IncomeDocumentRow;

const answered: TeamQuestion = { id: 'a1', question: { en: 'Who sent ₹20,000 in May?', local: '…' }, about: ['t3'], answer: 'My SHG loan', answeredAt: '2026-12-16T00:00:00Z' };

async function pack(questions: TeamQuestion[] = []): Promise<{ pack: EvidencePack; docs: IncomeDocumentRow[] }> {
  const docs = [await statement(), photo()];
  const summary = summarize(docs.map((d) => ({ ...d, kind: d.kind as 'bank_statement' | 'photo' })), { applicantName: TAILOR.applicantName, existingLoanMonthlyCost: 0 });
  return { pack: buildEvidence(docs, summary, questions, 'kn'), docs };
}

describe('the evidence pack', () => {
  it('numbers every transaction, keeps parties masked and takes the rules’ numbers as they are', async () => {
    const { pack: p } = await pack([answered]);
    expect(p.txns.length).toBeGreaterThan(20);
    expect(p.txns[0].id).toBe('t1');
    expect(p.txns.every((t, i) => t.id === `t${i + 1}`)).toBe(true);
    // Dates in order, amounts in rupees.
    expect(p.txns.map((t) => t.date)).toEqual(p.txns.map((t) => t.date).sort());
    expect(p.txns.some((t) => t.notIncome === 'loan')).toBe(true);
    // No real name or UPI id: the holder's name never appears, and parties are masked.
    expect(JSON.stringify(p)).not.toContain(TAILOR.holder);
    expect(p.txns.filter((t) => t.party).every((t) => t.party!.includes('…'))).toBe(true);
    expect(p.summary.monthlyIncome).toBeGreaterThan(0);
    expect(p.photos).toEqual([{ id: 'p1', documentId: 'd2', kind: 'shg_book', mimeType: 'image/png' }]);
    expect(p.answers).toEqual([{ id: 'a1', question: 'Who sent ₹20,000 in May?', answer: 'My SHG loan' }]);
    expect(knownIds(p).has('a1')).toBe(true);
  });

  it('finds transactions by month, direction, size and whether they were counted', async () => {
    const { pack: p } = await pack();
    const month = p.txns[0].date.slice(0, 7);
    const found = findTxns(p, { month, direction: 'in', counted: true, minAmount: 100 });
    expect(found.total).toBeGreaterThan(0);
    expect(found.txns.every((t) => t.date.startsWith(month) && t.direction === 'in' && t.notIncome === null && t.amount >= 100)).toBe(true);
    expect(findTxns(p, { counted: false }).txns.every((t) => t.notIncome !== null)).toBe(true);
    expect(findTxns(p, { ids: ['t2', 't5'] }).txns.map((t) => t.id)).toEqual(['t2', 't5']);
    expect(findTxns(p, {}).txns.length).toBeLessThanOrEqual(80);
  });

  it('runs again when a file or an answer changes, not when an unanswered question is added', async () => {
    const { docs } = await pack();
    const base = inputDigest(docs, []);
    expect(inputDigest([...docs].reverse(), [])).toBe(base);
    expect(inputDigest([...docs, photo('d3')], [])).not.toBe(base);
    expect(inputDigest(docs, [{ ...answered, answer: null, answeredAt: null }])).toBe(base);
    expect(inputDigest(docs, [answered])).not.toBe(base);
  });

  it('describes what a report cites', async () => {
    const { pack: p } = await pack([answered]);
    const cited = describeCited(p, ['t1', 'p1', 'a1', 'summary', 'zz'], [answered]);
    expect(cited.t1).toMatchObject({ kind: 'txn', date: p.txns[0].date, amount: p.txns[0].amount });
    expect(cited.p1).toEqual({ kind: 'photo', photoKind: 'shg_book', documentId: 'd2' });
    expect(cited.a1).toMatchObject({ kind: 'answer', answer: 'My SHG loan' });
    expect(cited.summary).toEqual({ kind: 'summary' });
    expect(cited.zz).toBeUndefined();
  });
});

describe('checking a report', () => {
  const known = new Set(['summary', 't1', 't2', 'p1', 'a1']);
  const good = {
    summary_en: 'A tailor paid by many customers.', summary_local: '…',
    points: [{ claim_en: 'Steady UPI income', claim_local: '…', evidence: ['t1', 'summary'], strength: 'strong' as const }],
    concerns: [], questions: [],
  };

  it('accepts a report that cites only what it was given', () => {
    expect(checkReport(good, known)).toEqual([]);
  });

  it('sends back made-up ids, uncited points and "strong" claims resting on a photo', () => {
    expect(checkReport({ ...good, points: [{ ...good.points[0], evidence: ['t99'] }] }, known)[0]).toContain('t99');
    expect(checkReport({ ...good, points: [{ ...good.points[0], evidence: [] }] }, known).join(' ')).toContain('needs evidence');
    expect(checkReport({ ...good, points: [{ ...good.points[0], evidence: ['p1'] }] }, known).join(' ')).toContain('strong');
    expect(checkReport({ ...good, points: [] }, known).join(' ')).toContain('at least one');
    expect(checkReport({ ...good, points: [{ ...good.points[0], evidence: ['t1', 't2', 'p1', 'a1', 'summary'] }] }, known).join(' ')).toContain('at most 4');
    expect(checkReport({ ...good, summary_en: 'x'.repeat(400) }, known).join(' ')).toContain('too long');
  });
});

describe('ClaudeDetective', () => {
  const report = {
    summary_en: 'Earns from about 40 customers a month.', summary_local: 'ತಿಂಗಳಿಗೆ ಸುಮಾರು 40 ಗ್ರಾಹಕರು.',
    points: [{ claim_en: 'Steady UPI income every month', claim_local: 'ಪ್ರತಿ ತಿಂಗಳು UPI ಹಣ', evidence: ['summary', 't1'], strength: 'strong' }],
    concerns: [{ text_en: 'One large credit', text_local: 'ಒಂದು ದೊಡ್ಡ ಹಣ', evidence: ['t2'] }],
    questions: [{ question_en: 'Who sent this?', question_local: 'ಇದನ್ನು ಯಾರು ಕಳಿಸಿದರು?', about: ['t2'] }],
  };

  function fakeClient(responses: unknown[]) {
    const create = vi.fn();
    for (const r of responses) create.mockResolvedValueOnce(r);
    return { client: { beta: { messages: { create } } } as unknown as Anthropic, create };
  }

  it('looks things up, fixes a rejected report, and hands back the story', async () => {
    const { pack: p } = await pack();
    const { client, create } = fakeClient([
      {
        stop_reason: 'tool_use',
        content: [
          { type: 'thinking', thinking: '', signature: 'sig' },
          { type: 'tool_use', id: 'u1', name: 'find_transactions', input: { month: null, direction: 'in', min_amount: 5000, party: null, counted: null, ids: null } },
          { type: 'tool_use', id: 'u2', name: 'view_photo', input: { photo_id: 'p1' } },
        ],
      },
      { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'u3', name: 'submit_report', input: { ...report, points: [{ ...report.points[0], evidence: ['t9999'] }] } }] },
      { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'u4', name: 'submit_report', input: report }] },
    ]);
    const photoSource = vi.fn(async () => ({ data: Buffer.from('png'), mimeType: 'image/png' }));
    const result = await new ClaudeDetective(client).run(p, photoSource);

    expect(result.story.summary).toEqual({ en: report.summary_en, local: report.summary_local });
    expect(result.story.points[0]).toMatchObject({ strength: 'strong', evidence: ['summary', 't1'] });
    expect(result.questions).toEqual([{ question: { en: 'Who sent this?', local: 'ಇದನ್ನು ಯಾರು ಕಳಿಸಿದರು?' }, about: ['t2'] }]);
    expect(photoSource).toHaveBeenCalledWith('p1');

    const second = create.mock.calls[1][0];
    expect(second).toMatchObject({ model: 'claude-opus-5-5', output_config: { effort: 'medium' }, fallbacks: 'default', betas: ['server-side-fallback-2026-07-01'] });
    expect(second.thinking).toBeUndefined();
    expect(second.system[0].cache_control).toEqual({ type: 'ephemeral' });
    // The applicant's data is in the first message, not the cached system prompt.
    expect(second.system[0].text).not.toContain('Kannada');
    expect(second.messages[0].content).toContain('Owner\'s language: Kannada');
    // Thinking passed back unchanged; the lookup and the photo come back as tool results.
    expect(second.messages[1].content[0]).toMatchObject({ type: 'thinking', signature: 'sig' });
    const [lookup, image] = second.messages[2].content;
    expect(JSON.parse(lookup.content).txns.every((t: { direction: string; amount: number }) => t.direction === 'in' && t.amount >= 5000)).toBe(true);
    expect(image.content[0]).toMatchObject({ type: 'image', source: { type: 'base64', media_type: 'image/png' } });
    // The bad report went back as an error naming the made-up id.
    const third = create.mock.calls[2][0];
    expect(third.messages.at(-1).content[0]).toMatchObject({ is_error: true });
    expect(third.messages.at(-1).content[0].content).toContain('t9999');
    // The stored conversation keeps no picture.
    expect(JSON.stringify(result.conversation)).not.toContain('base64');
  });

  it('does not show a photo when photos are off', async () => {
    const { pack: p } = await pack();
    const { client, create } = fakeClient([
      { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'u1', name: 'view_photo', input: { photo_id: 'p1' } }] },
      { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'u2', name: 'submit_report', input: report }] },
    ]);
    await new ClaudeDetective(client).run(p, async () => null);
    expect(create.mock.calls[1][0].messages.at(-1).content[0]).toMatchObject({ is_error: true });
  });

  it('gives up on a refusal', async () => {
    const { pack: p } = await pack();
    const { client } = fakeClient([{ stop_reason: 'refusal', content: [] }]);
    await expect(new ClaudeDetective(client).run(p, async () => null)).rejects.toThrow(DetectiveFailedError);
  });

  it('briefs with the largest counted money in', async () => {
    const { pack: p } = await pack();
    const text = briefing(p);
    expect(text).toContain('<application>');
    expect(text).toContain('"id":"p1"');
    expect(text).toContain('"viewable":true');
  });
});
