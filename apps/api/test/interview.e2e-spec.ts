import type { NestExpressApplication } from '@nestjs/platform-express';
import { Pool } from 'pg';
import { CURRENT_NOTICE_VERSION } from '../src/consent/notice.js';
import { client, signInWithPhone, startApp } from './support/app.js';
import { ensureCatalogLive } from './support/staff.js';

/** The Kolar tailor's answers, in the order Saathi asks. */
const TAILOR: [string, string | number][] = [
  ['business_stage', 'running'],
  ['loan_purpose', 'machines'],
  ['funding_deadline', '2027-02-01'],
  ['loan_amount', 50000],
  ['activity_sector', 'services'],
  ['activity', 'Tailoring shop, blouses and school uniforms'],
  ['traditional_trade', 'tailor'],
  // Asked straight after the trade, because PM Vishwakarma turns on it. He isn't sure, so it waits for the results screen.
  ['family_trade', 'not_sure'],
  ['business_age_years', 8],
  ['district', 'kolar'],
  ['area', 'rural'],
  ['gender', 'male'],
  ['age', 35],
  ['social_category', 'general'],
  ['is_minority', 'false'],
  ['loan_default', 'false'],
  ['govt_scheme_loan_5y', 'none'],
  ['govt_employee_family', 'false'],
  ['existing_loans', 'done'],
];

// The phase 1 "done when", through the API: a tailor in Kolar answers in Kannada and gets
// MUDRA eligible, PMEGP not eligible (new units only) and Vishwakarma maybe, each with its source.
describe('Interview, results and choice', () => {
  let app: NestExpressApplication;
  let pool: Pool;
  beforeAll(async () => {
    process.env.AGENT_MODE = 'scripted';
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    await ensureCatalogLive(pool);
    app = await startApp();
  });
  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  async function applicant(language = 'kn') {
    const { cookie, body } = await signInWithPhone(app, undefined, language);
    await client(app).post('/consent', { noticeVersion: CURRENT_NOTICE_VERSION, language }, cookie).expect(200);
    return { cookie, userId: body.user.id as string };
  }

  it('needs the current notice agreed first', async () => {
    const { cookie } = await signInWithPhone(app);
    await client(app).post('/applications', {}, cookie).expect(403);
  });

  it('the Kolar tailor, in Kannada', async () => {
    const api = client(app);
    const { cookie, userId } = await applicant('kn');

    const started = await api.post('/applications', {}, cookie).expect(200);
    const id = started.body.application.id;
    expect(started.body.agentMode).toBe('scripted');
    expect(started.body.messages[0]).toMatchObject({ role: 'agent' });
    expect(started.body.messages[0].text).toContain('ನಮಸ್ಕಾರ');
    expect(started.body.question.key).toBe('business_stage');
    // Starting again returns the same application.
    expect((await api.post('/applications', {}, cookie).expect(200)).body.application.id).toBe(id);

    // Results are refused until the interview is done.
    await api.get(`/applications/${id}/results`, cookie).expect(409);

    // A moneylender loan: ₹40,000 at 3% a month.
    await api.post(`/applications/${id}/loans`, { lenderType: 'moneylender', amount: 40000, ratePercent: 3, ratePeriod: 'month' }, cookie).expect(201);

    // A wrong answer is refused.
    await api.post(`/applications/${id}/answer`, { fact: 'business_stage', value: 'flying' }, cookie).expect(400);

    let view = started.body;
    for (const [fact, value] of TAILOR) {
      expect(view.question?.key).toBe(fact);
      view = (await api.post(`/applications/${id}/answer`, { fact, value }, cookie).expect(200)).body;
    }
    expect(view.question).toBeNull();
    expect(view.application.stage).toBe('results');
    // The conversation: the agent asked every question in Kannada; the applicant's taps show as their messages.
    expect(view.messages.filter((m: { role: string }) => m.role === 'applicant')).toHaveLength(TAILOR.length);
    expect(view.messages.at(-1).text).toContain('ಧನ್ಯವಾದ');

    const results = (await api.get(`/applications/${id}/results`, cookie).expect(200)).body;
    const byId = Object.fromEntries(results.schemes.map((s: { schemeId: string }) => [s.schemeId, s]));
    expect(byId.mudra.status).toBe('eligible');
    expect(byId.mudra.window.state).toBe('open');

    expect(byId.pmegp.status).toBe('not_eligible');
    const pmegpFail = byId.pmegp.conditions.find((c: { result: string }) => c.result === 'not_met');
    expect(pmegpFail.id).toBe('new_unit');
    expect(pmegpFail.failReason.kn).toBeTruthy();
    expect(pmegpFail.source.url).toMatch(/^https:\/\/pmegp\.msme\.gov\.in\//);

    expect(byId['pm-vishwakarma'].status).toBe('maybe');
    expect(byId['pm-vishwakarma'].questions.map((q: { key: string }) => q.key)).toEqual(['family_trade']);
    expect(byId['pm-vishwakarma'].questions[0].question.kn).toBeTruthy();

    // Every scheme carries its sources; every condition its quote.
    for (const s of results.schemes) {
      expect(s.sources.length).toBeGreaterThan(0);
      for (const c of s.conditions) expect(c.source.quote.length).toBeGreaterThan(4);
    }
    // Eligible first.
    expect(results.schemes[0].status).toBe('eligible');

    // The moneylender loan costs ₹14,400 a year; at an example 12% bank rate, ₹4,800.
    expect(results.loans[0]).toMatchObject({ yearlyCost: 14400, bankExampleCost: 4800, saving: 9600 });

    // Answering the one question settles Vishwakarma.
    await api.post(`/applications/${id}/answer`, { fact: 'family_trade', value: 'true' }, cookie).expect(200);
    const settled = (await api.get(`/applications/${id}/results`, cookie).expect(200)).body;
    expect(settled.schemes.find((s: { schemeId: string }) => s.schemeId === 'pm-vishwakarma').status).toBe('eligible');

    // Choosing: not a scheme that doesn't fit; yes to MUDRA; or the plain bank loan.
    await api.post(`/applications/${id}/choice`, { path: 'scheme', schemeId: 'pmegp' }, cookie).expect(409);
    const chosen = (await api.post(`/applications/${id}/choice`, { path: 'scheme', schemeId: 'mudra' }, cookie).expect(200)).body;
    expect(chosen.application).toMatchObject({ stage: 'chosen', choice: { path: 'scheme', schemeId: 'mudra', status: 'eligible' } });
    expect(chosen.application.choiceName.kn).toBeTruthy();
    await api.post(`/applications/${id}/choice`, { path: 'bank_loan' }, cookie).expect(200);

    // Someone else can't see it.
    const other = await applicant('en');
    await api.get(`/applications/${id}`, other.cookie).expect(404);

    // The history log has the steps, with no answers in it.
    const history = (await api.get('/me/history', cookie).expect(200)).body.events.map((e: { action: string }) => e.action);
    expect(history).toEqual(expect.arrayContaining(['application.started', 'answers.saved', 'loan.added', 'schemes.checked', 'path.chosen']));
    const audit = await pool.query("select details from audit_events where subject_id = $1 and action = 'answers.saved'", [userId]);
    expect(JSON.stringify(audit.rows)).not.toContain('kolar');

    // Delete my data removes the answers, loans and conversation.
    await api.delete('/me', cookie).expect(200);
    const left = await pool.query(
      `select (select count(*) from profiles where user_id = $1) as profiles,
              (select count(*) from existing_loans where user_id = $1) as loans,
              (select count(*) from applications where user_id = $1) as applications`,
      [userId],
    );
    expect(left.rows[0]).toEqual({ profiles: '0', loans: '0', applications: '0' });
  });
});
