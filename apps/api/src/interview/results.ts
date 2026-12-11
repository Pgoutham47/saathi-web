import { factDef, isGroupApplicant, PERSON_ONLY_FACTS, type FactKey, type Facts, type Text } from '../profile/facts.js';
import { rankSchemes, windowState, type ConditionResult, type SchemeStatus, type WindowState } from '../schemes/engine.js';
import type { LiveScheme } from '../schemes/schemes.service.js';
import type { ExistingLoan } from './interview.repository.js';
import { compareWithBank } from './loan-cost.js';
import { questionView, type QuestionView } from './questions.js';

export interface SchemeResult {
  schemeId: string;
  versionId: string;
  name: Text;
  runBy: Text;
  level: 'central' | 'karnataka';
  benefitType: 'subsidy' | 'interest' | 'loan';
  benefit: Text;
  maxLoan?: number;
  amountFits: boolean;
  status: SchemeStatus;
  window: WindowState & { note?: Text };
  /** Every condition with its result and the line of the official source it comes from. */
  conditions: {
    id: string;
    result: ConditionResult;
    label: Text;
    failReason: Text;
    source: { url: string; quote: string; page?: string };
  }[];
  /** For "maybe": the questions that settle it, in order. */
  questions: QuestionView[];
  documents: Text[];
  howToApply: Text;
  applyUrl?: string;
  sources: { title: string; url: string; date?: string }[];
  lastChecked: string;
}

export interface Results {
  deadline?: string;
  schemes: SchemeResult[];
  loans: (Pick<ExistingLoan, 'id' | 'lenderType' | 'amount' | 'rateBasisPoints' | 'ratePeriod'> & ReturnType<typeof compareWithBank>)[];
}

const today = () => new Date().toISOString().slice(0, 10);

const askable = (key: FactKey, facts: Facts) => factDef(key).askIf?.(facts) ?? true;

/** The results screen: every live scheme, ranked, with reasons and sources; and what current loans cost. */
export function buildResults(live: LiveScheme[], facts: Facts, loans: ExistingLoan[], on = today()): Results {
  const byId = new Map(live.map((s) => [s.data.id, s]));
  const schemes = rankSchemes(
    live.map((s) => s.data),
    facts,
  )
    // A "maybe" that only a question we don't ask this person could settle (the sensitive sanitation-work question, when
    // nothing they said points to it) is left out: we neither ask it nor show the scheme.
    .filter((outcome) => outcome.status !== 'maybe' || outcome.missingFacts.length === 0 || outcome.missingFacts.some((k) => askable(k, facts)))
    // Phase 6: a group can't answer for one person (age, gender, caste, religion), so a "maybe" that needs one of those is left out for a group.
    .filter((outcome) => !isGroupApplicant(facts) || outcome.status !== 'maybe' || !outcome.missingFacts.some((k) => PERSON_ONLY_FACTS.includes(k)))
    .map((outcome): SchemeResult => {
      const { versionId, data } = byId.get(outcome.schemeId)!;
      const conditions = data.conditions
        .map((c, i) => ({ c, outcome: outcome.conditions[i] }))
        // Conditions that don't apply to this person (a rule for loans above ₹10 lakh, say) are left out.
        .filter(({ outcome }) => outcome.result !== 'not_applicable')
        .map(({ c, outcome }) => ({
          id: c.id,
          result: outcome.result,
          label: c.label,
          failReason: c.failReason,
          source: c.source,
        }));
      return {
        schemeId: data.id,
        versionId,
        name: data.name,
        runBy: data.runBy,
        level: data.level,
        benefitType: data.benefitType,
        benefit: data.benefit,
        maxLoan: data.maxLoan,
        amountFits: outcome.amountFits,
        status: outcome.status,
        window: {
          ...windowState(data.window, on),
          ...('note' in data.window ? { note: data.window.note } : {}),
        },
        conditions,
        questions: outcome.missingFacts.filter((k) => askable(k, facts)).map((k) => questionView(factDef(k))),
        documents: data.documents,
        howToApply: data.howToApply,
        applyUrl: data.applyUrl,
        sources: data.sources,
        lastChecked: data.lastChecked,
      };
    });
  const deadline = typeof facts.funding_deadline === 'string' ? facts.funding_deadline : undefined;
  // Application windows are known. A disbursement date requires a lender's confirmation.
  function timing(s: SchemeResult) {
    if (s.window.state === 'open') return 0;
    if (s.window.state === 'check') return 1;
    if (s.window.state === 'closed' && s.window.opens && deadline && s.window.opens <= deadline) return 2;
    return 3;
  }
  schemes.sort((a, b) => Number(a.status === 'not_eligible') - Number(b.status === 'not_eligible')
    || Number(b.amountFits) - Number(a.amountFits)
    || (deadline ? timing(a) - timing(b) : 0));
  return {
    deadline,
    schemes,
    loans: loans.map((l) => ({
      id: l.id,
      lenderType: l.lenderType,
      amount: l.amount,
      rateBasisPoints: l.rateBasisPoints,
      ratePeriod: l.ratePeriod,
      ...compareWithBank(l),
    })),
  };
}

/** What the agent is told: enough to explain the results in a few sentences, in English (it answers in the applicant's language). */
export function resultsForAgent(results: Results) {
  return {
    schemes: results.schemes.map((s) => ({
      name: s.name.en,
      status: s.status,
      benefit: s.benefit.en,
      reasons_not_met: s.conditions.filter((c) => c.result === 'not_met').map((c) => c.failReason.en),
      questions_to_settle: s.questions.map((q) => q.question.en),
      applications: s.window.state,
      window_note: s.window.note?.en,
    })),
    note: 'The bank or office makes the final decision. The results screen shows every reason and official source.',
  };
}
