import type Anthropic from '@anthropic-ai/sdk';
import type { FileSection } from '../../application-file/file-builder.js';
import { buildFilePack, describeRefs, knownRefs } from './file-input.js';
import { briefing, checkReview, ClaudeBankManager, ManagerFailedError, type Submitted } from './manager.js';

const t = (en: string, kn = `${en} (kn)`, hi = `${en} (hi)`) => ({ en, kn, hi });

const SECTIONS: FileSection[] = [
  { id: 'loan', title: t('The loan'), fields: [{ label: t('Amount'), value: t('₹2,00,000') }, { label: t('For'), value: t('Machines or tools') }] },
  { id: 'income', title: t('Income'), fields: [{ label: t('Income in a month'), value: t('₹34,500') }, { label: t('Trust level'), value: t('Medium') }] },
  { id: 'udyam', title: t('Udyam registration'), fields: [{ label: t('Udyam number'), value: t('Not given') }] },
  { id: 'documents', title: t('Documents'), fields: [{ label: t('Aadhaar'), value: t('Aadhaar: XXXX XXXX 0124'), note: 'masked' }, { label: t('PAN'), value: t('Missing'), note: 'missing' }] },
];

const pack = (missing: string[] = []) => buildFilePack(SECTIONS, missing, 'kn');

const review: Submitted = {
  verdict: 'needs_work',
  summary_en: 'A practice review: the file is close, but a branch would ask for more.',
  summary_local: 'ಅಭ್ಯಾಸದ ಪರಿಶೀಲನೆ.',
  objections: [
    {
      severity: 'would_ask', about: ['udyam.1'], why_en: 'No Udyam registration.', why_local: 'ಉದ್ಯಮ್ ಇಲ್ಲ.', fix_en: 'Register on Udyam; it is free.', fix_local: 'ಉದ್ಯಮ್ ನೋಂದಣಿ ಮಾಡಿ.', screen: 'udyam',
    },
  ],
  strengths: [{ text_en: 'Steady income every month.', text_local: 'ಸ್ಥಿರ ಆದಾಯ.', about: ['income.1', 'income'] }],
  questions: [1, 2, 3].map((n) => ({ question_en: `Question ${n}?`, question_local: `ಪ್ರಶ್ನೆ ${n}?`, tip_en: 'Bring the quotation.', tip_local: 'ಕೊಟೇಶನ್ ತನ್ನಿ.' })),
};

describe('the file as the manager reads it', () => {
  it('gives every section and field a ref, in English, with its note', () => {
    const p = pack(['pan']);
    expect(p.language).toBe('kn');
    expect(p.missing).toEqual(['pan']);
    expect(p.sections[0]).toEqual({
      id: 'loan',
      title: 'The loan',
      fields: [
        { ref: 'loan.1', label: 'Amount', value: '₹2,00,000', note: null },
        { ref: 'loan.2', label: 'For', value: 'Machines or tools', note: null },
      ],
    });
    expect(p.sections[3].fields[1]).toMatchObject({ ref: 'documents.2', note: 'missing' });
    expect([...knownRefs(p)]).toEqual(expect.arrayContaining(['loan', 'loan.1', 'income.2', 'documents.2']));
    expect(knownRefs(p).has('loan.3')).toBe(false);
  });

  it("hides people's names: the applicant's and a group's members'", () => {
    const sections: FileSection[] = [
      { id: 'applicant', title: t('About you'), fields: [{ label: t('Name'), value: t('Asha Test') }, { label: t('Mobile'), value: t('••••••1234') }] },
      {
        id: 'group',
        title: t('Your group'),
        fields: [
          { label: t('Group'), value: t('Sri Lakshmi SHG') },
          { label: t('Members'), value: t('Asha Test (Leader), Meena Demo (Member)') },
          { label: t('Phones they said yes from'), value: t('Asha Test ••••••1234, Meena Demo ••••••5678') },
        ],
      },
    ];
    const text = JSON.stringify(buildFilePack(sections, [], 'en'));
    expect(text).not.toContain('Asha');
    expect(text).not.toContain('Meena');
    const [applicant, group] = buildFilePack(sections, [], 'en').sections;
    expect(applicant.fields[0].value).toBe('Given (name hidden)');
    expect(group.fields.map((f) => f.value)).toEqual(['Sri Lakshmi SHG', 'Member 1 (Leader), Member 2 (Member)', '2 phones given (names hidden)']);
    const missingName = buildFilePack([{ id: 'applicant', title: t('About you'), fields: [{ label: t('Name'), value: t('Missing'), note: 'missing' }] }], [], 'en');
    expect(missingName.sections[0].fields[0].value).toBe('Missing');
  });

  it('keeps the mobile, the Udyam number and protected facts out of what goes to Claude', () => {
    const t = (en: string) => ({ en, kn: en, hi: en });
    const sections: FileSection[] = [
      { id: 'applicant', title: t('About you'), fields: [{ label: t('Name'), value: t('Asha Test') }, { label: t('Mobile'), value: t('••••••1234') }] },
      {
        id: 'business',
        title: t('You and your business'),
        fields: [
          { label: t('What the business does'), value: t('Tailoring') },
          { label: t('Gender'), value: t('Woman') },
          { label: t('Category'), value: t('SC') },
          { label: t('Religious minority'), value: t('No') },
          { label: t('Education'), value: t('Class 10') },
          { label: t('Family income in a year'), value: t('₹1,20,000') },
        ],
      },
      { id: 'udyam', title: t('Udyam registration'), fields: [{ label: t('Udyam number'), value: t('UDYAM-KR-08-0012345') }] },
    ];
    const pack = buildFilePack(sections, [], 'en');
    const text = JSON.stringify(pack);
    for (const kept of ['1234', 'Woman', 'SC', 'Class 10', '1,20,000', 'UDYAM-KR']) expect(text).not.toContain(kept);
    expect(pack.sections[1].fields.map((f) => f.value)).toEqual(['Tailoring', 'Given (hidden)', 'Given (hidden)', 'Given (hidden)', 'Given (hidden)', 'Given (hidden)']);
    expect(pack.sections[2].fields[0].value).toBe('Registered (number hidden)');
    const notRegistered = buildFilePack([{ id: 'udyam', title: t('Udyam'), fields: [{ label: t('Udyam number'), value: t('Not registered yet') }] }], [], 'en');
    expect(notRegistered.sections[0].fields[0].value).toBe('Not registered yet');
  });

  it('says what each cited ref is, in all three languages, and drops refs the file lacks', () => {
    expect(describeRefs(SECTIONS, ['loan.1', 'udyam', 'loan.9', 'nope.1', 'loan.x'])).toEqual({
      'loan.1': { section: t('The loan'), field: t('Amount') },
      udyam: { section: t('Udyam registration'), field: null },
    });
  });

  it('briefs with the language, what is missing and each line by its ref', () => {
    const text = briefing(pack(['pan']));
    expect(text).toContain("Owner's language: Kannada");
    expect(text).toContain('Required documents still missing: pan');
    expect(text).toContain('[loan] The loan');
    expect(text).toContain('loan.1 Amount: ₹2,00,000');
    expect(text).toContain('documents.2 PAN: Missing (missing)');
    expect(briefing(pack())).toContain('Required documents still missing: none');
  });
});

describe('checking a review', () => {
  it('accepts a review that cites the file', () => {
    expect(checkReview(review, pack())).toEqual([]);
  });

  it('refuses refs the file does not have, and objections without refs', () => {
    const bad = { ...review, objections: [{ ...review.objections[0], about: ['udyam.7'] }, { ...review.objections[0], about: [] }] };
    const problems = checkReview(bad, pack()).join(' ');
    expect(problems).toContain('udyam.7');
    expect(problems).toContain('at least one ref');
  });

  it('keeps the verdict and the objections in agreement', () => {
    const rejecting = { ...review.objections[0], severity: 'would_reject' as const };
    expect(checkReview({ ...review, verdict: 'ready', objections: [rejecting] }, pack()).join(' ')).toContain('"ready"');
    expect(checkReview({ ...review, verdict: 'likely_rejected' }, pack()).join(' ')).toContain('"likely_rejected"');
    expect(checkReview({ ...review, verdict: 'ready', objections: [] }, pack(['pan'])).join(' ')).toContain('missing (pan)');
    expect(checkReview({ ...review, verdict: 'needs_work', objections: [] }, pack()).join(' ')).toContain('needs objections');
    expect(checkReview({ ...review, verdict: 'ready', objections: [] }, pack())).toEqual([]);
  });

  it('wants 3 to 5 questions, 1 to 4 strengths and a short summary', () => {
    expect(checkReview({ ...review, questions: review.questions.slice(0, 2) }, pack()).join(' ')).toContain('3 to 5 questions');
    expect(checkReview({ ...review, strengths: [] }, pack()).join(' ')).toContain('1 to 4 strengths');
    expect(checkReview({ ...review, summary_en: 'x'.repeat(400) }, pack()).join(' ')).toContain('too long');
  });
});

describe('ClaudeBankManager', () => {
  function fakeClient(responses: unknown[]) {
    const create = vi.fn();
    for (const r of responses) create.mockResolvedValueOnce(r);
    return { client: { beta: { messages: { create } } } as unknown as Anthropic, create };
  }

  it('sends a review with a made-up ref back to be fixed, then hands back the fixed one', async () => {
    const { client, create } = fakeClient([
      {
        stop_reason: 'tool_use',
        content: [
          { type: 'thinking', thinking: '', signature: 'sig' },
          { type: 'tool_use', id: 'u1', name: 'submit_review', input: { ...review, strengths: [{ ...review.strengths[0], about: ['bank.1'] }] } },
        ],
      },
      { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'u2', name: 'submit_review', input: review }] },
    ]);
    const result = await new ClaudeBankManager(client).run(pack());

    expect(result.review).toMatchObject({
      agent: 'bank_manager',
      verdict: 'needs_work',
      summary: { en: review.summary_en, local: review.summary_local },
      objections: [{ severity: 'would_ask', about: ['udyam.1'], screen: 'udyam', fix: { en: 'Register on Udyam; it is free.', local: 'ಉದ್ಯಮ್ ನೋಂದಣಿ ಮಾಡಿ.' } }],
      strengths: [{ about: ['income.1', 'income'] }],
    });
    expect(result.review.questions).toHaveLength(3);

    const second = create.mock.calls[1][0];
    expect(second).toMatchObject({ model: 'claude-opus-5-5', output_config: { effort: 'medium' }, fallbacks: 'default', betas: ['server-side-fallback-2026-07-01'] });
    expect(second.tools[0]).toMatchObject({ name: 'submit_review', strict: true });
    expect(second.tool_choice).toBeUndefined();
    expect(second.system[0].cache_control).toEqual({ type: 'ephemeral' });
    // The applicant's data is in the first message, not the cached system prompt; the persona names no bank.
    expect(second.system[0].text).not.toContain('Kannada');
    expect(second.system[0].text).not.toMatch(/\b(SBI|State Bank|Canara|HDFC|ICICI|Axis|Bank of Baroda)\b/);
    expect(second.messages[0].content).toContain("Owner's language: Kannada");
    expect(second.messages[1].content[0]).toMatchObject({ type: 'thinking', signature: 'sig' });
    expect(second.messages[2].content[0]).toMatchObject({ is_error: true });
    expect(second.messages[2].content[0].content).toContain('bank.1');
  });

  it('asks again when it ends without a review, and gives up on a refusal', async () => {
    const { client, create } = fakeClient([
      { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Thinking it over.' }] },
      { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'u1', name: 'submit_review', input: review }] },
    ]);
    await new ClaudeBankManager(client).run(pack());
    expect(create.mock.calls[1][0].messages.at(-1).content).toContain('submit_review');

    const refusing = fakeClient([{ stop_reason: 'refusal', content: [] }]);
    await expect(new ClaudeBankManager(refusing.client).run(pack())).rejects.toThrow(ManagerFailedError);
  });
});
