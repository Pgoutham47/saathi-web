import { yearlyCost, yearlyRate } from '../interview/loan-cost.js';
import type { Text } from '../profile/facts.js';
import { SCORE_CONFIG, WEIGHT_OF, type ScoreInputId } from './config.js';
import type { ScoreInputs } from './inputs.js';
import { guardInputs } from './proxy-guard.js';

/**
 * The readiness score: fixed published weights (config.ts), plain reasons in three languages, labelled "not yet
 * calibrated". The same inputs always give the same score. It is a guide, never a credit decision.
 */

export type ReadinessBand = 'ready' | 'getting_there' | 'needs_work';

export interface ScorePart {
  id: ScoreInputId;
  weight: number;
  /** Points given, 0..weight (one decimal). */
  points: number;
  /** False when there was nothing to measure yet (no income proof). */
  measured: boolean;
  reason: Text;
  /** What the applicant can do to raise it; null when it is already full or nothing can be done now. */
  tip: Text | null;
}

export interface ReadinessScore {
  version: string;
  calibrated: false;
  score: number;
  band: ReadinessBand;
  parts: ScorePart[];
  label: Text;
  notADecision: Text;
}

const t = (en: string, kn: string, hi: string): Text => ({ en, kn, hi });
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const x = (n: number) => (Math.round(n * 10) / 10).toString();
const each = (f: (lang: keyof Text) => string): Text => ({ en: f('en'), kn: f('kn'), hi: f('hi') });

export const NOT_CALIBRATED = t(
  'Not yet calibrated: the weights are fixed and published, not yet checked against real repayments.',
  'ಇನ್ನೂ ಹೊಂದಿಸಿಲ್ಲ: ತೂಕಗಳು ನಿಗದಿತ ಮತ್ತು ಪ್ರಕಟಿತ, ನಿಜವಾದ ಮರುಪಾವತಿಗೆ ಇನ್ನೂ ಹೋಲಿಸಿಲ್ಲ.',
  'अभी कैलिब्रेट नहीं: वज़न तय और प्रकाशित हैं, असली चुकौती से अभी जाँचे नहीं गए।',
);
export const NOT_A_DECISION = t(
  'This is a guide to how ready the file is. It is not a loan decision: the lender decides, and the scheme rules decide eligibility.',
  'ಇದು ಫೈಲ್ ಎಷ್ಟು ಸಿದ್ಧವಾಗಿದೆ ಎಂಬುದರ ಮಾರ್ಗದರ್ಶಿ. ಇದು ಸಾಲದ ನಿರ್ಧಾರವಲ್ಲ: ಸಾಲ ನೀಡುವವರು ನಿರ್ಧರಿಸುತ್ತಾರೆ, ಅರ್ಹತೆಯನ್ನು ಯೋಜನೆಯ ನಿಯಮಗಳು ನಿರ್ಧರಿಸುತ್ತವೆ.',
  'यह बताता है कि फ़ाइल कितनी तैयार है। यह कर्ज़ का फ़ैसला नहीं है: फ़ैसला कर्ज़ देने वाला करता है, और पात्रता योजना के नियम तय करते हैं।',
);

/** Monthly instalment for `amount` at the example rate and term. */
export function exampleInstalment(amount: number) {
  const r = SCORE_CONFIG.example.ratePercent / 100 / 12;
  return Math.ceil((amount * r) / (1 - (1 + r) ** -SCORE_CONFIG.example.months));
}

export function bandOf(score: number): ReadinessBand {
  if (score >= SCORE_CONFIG.bandCuts.ready) return 'ready';
  if (score >= SCORE_CONFIG.bandCuts.gettingThere) return 'getting_there';
  return 'needs_work';
}

const ADD_PROOF = t(
  'Add your bank’s PDF e-statement for the last 6 months.',
  'ಕಳೆದ 6 ತಿಂಗಳ ನಿಮ್ಮ ಬ್ಯಾಂಕಿನ PDF ಇ-ಸ್ಟೇಟ್‌ಮೆಂಟ್ ಸೇರಿಸಿ.',
  'पिछले 6 महीने का अपने बैंक का PDF ई-स्टेटमेंट जोड़ें।',
);

function incomeTrust(i: ScoreInputs): Omit<ScorePart, 'id' | 'weight'> {
  const share = { high: 1, medium: 0.7, low: 0.35, not_usable: 0 } as const;
  if (!i.incomeTrust) return { points: 0, measured: false, reason: t('No income proof added yet.', 'ಆದಾಯ ಪುರಾವೆ ಇನ್ನೂ ಸೇರಿಸಿಲ್ಲ.', 'आमदनी का सबूत अभी नहीं जोड़ा।'), tip: ADD_PROOF };
  const words = {
    high: t('The income proof is bank-signed and checks out: trust level high.', 'ಆದಾಯ ಪುರಾವೆಗೆ ಬ್ಯಾಂಕ್ ಸಹಿ ಇದೆ ಮತ್ತು ಸರಿಯಾಗಿದೆ: ವಿಶ್ವಾಸಾರ್ಹತೆ ಹೆಚ್ಚು.', 'आमदनी के सबूत पर बैंक के हस्ताक्षर हैं और सही है: भरोसा ऊँचा।'),
    medium: t('The income proof checks out, but its source could not be fully confirmed: trust level medium.', 'ಆದಾಯ ಪುರಾವೆ ಸರಿಯಾಗಿದೆ, ಆದರೆ ಮೂಲವನ್ನು ಪೂರ್ತಿ ಖಚಿತಪಡಿಸಲಾಗಲಿಲ್ಲ: ವಿಶ್ವಾಸಾರ್ಹತೆ ಮಧ್ಯಮ.', 'आमदनी का सबूत सही है, पर स्रोत पूरी तरह पक्का नहीं हो सका: भरोसा मध्यम।'),
    low: t('The income proof can only partly be checked: trust level low.', 'ಆದಾಯ ಪುರಾವೆಯನ್ನು ಭಾಗಶಃ ಮಾತ್ರ ಪರಿಶೀಲಿಸಬಹುದು: ವಿಶ್ವಾಸಾರ್ಹತೆ ಕಡಿಮೆ.', 'आमदनी के सबूत को कुछ हद तक ही जाँचा जा सका: भरोसा कम।'),
    not_usable: t('The income proof could not be used (the file looks changed).', 'ಆದಾಯ ಪುರಾವೆಯನ್ನು ಬಳಸಲಾಗಲಿಲ್ಲ (ಫೈಲ್ ಬದಲಾದಂತೆ ಕಾಣುತ್ತದೆ).', 'आमदनी का सबूत इस्तेमाल नहीं हो सका (फ़ाइल बदली हुई लगती है)।'),
  };
  return { points: share[i.incomeTrust], measured: true, reason: words[i.incomeTrust], tip: i.incomeTrust === 'high' ? null : ADD_PROOF };
}

function steadiness(i: ScoreInputs): Omit<ScorePart, 'id' | 'weight'> {
  if (!i.monthlyIncome || i.weakestMonthIncome === null) {
    return { points: 0, measured: false, reason: t('No monthly income figures yet.', 'ತಿಂಗಳ ಆದಾಯದ ಅಂಕಿಗಳು ಇನ್ನೂ ಇಲ್ಲ.', 'महीने की आमदनी के आँकड़े अभी नहीं।'), tip: ADD_PROOF };
  }
  const ratio = i.weakestMonthIncome / i.monthlyIncome;
  const points = ratio >= 0.8 ? 1 : ratio >= 0.6 ? 10 / 15 : ratio >= 0.4 ? 6 / 15 : 2 / 15;
  const pct = Math.round(ratio * 100);
  return {
    points,
    measured: true,
    reason: each((l) =>
      ({
        en: `The weakest month (${inr(i.weakestMonthIncome!)}) was ${pct}% of a usual month (${inr(i.monthlyIncome!)}).`,
        kn: `ಅತ್ಯಂತ ಕಡಿಮೆ ತಿಂಗಳು (${inr(i.weakestMonthIncome!)}) ಸಾಮಾನ್ಯ ತಿಂಗಳ (${inr(i.monthlyIncome!)}) ${pct}% ಇತ್ತು.`,
        hi: `सबसे कमज़ोर महीना (${inr(i.weakestMonthIncome!)}) आम महीने (${inr(i.monthlyIncome!)}) का ${pct}% था।`,
      })[l],
    ),
    tip: null,
  };
}

function instalmentCover(i: ScoreInputs): Omit<ScorePart, 'id' | 'weight'> {
  if (!i.amountAsked) return { points: 0, measured: false, reason: t('The loan amount is not known yet.', 'ಸಾಲದ ಮೊತ್ತ ಇನ್ನೂ ತಿಳಿದಿಲ್ಲ.', 'कर्ज़ की रकम अभी पता नहीं।'), tip: null };
  if (i.safeInstalment === null) {
    return { points: 0, measured: false, reason: t('Add a readable statement and monthly expenses to estimate a repayment.', 'ಕಂತಿನ ಅಂದಾಜಿಗೆ ಓದಬಹುದಾದ ಸ್ಟೇಟ್‌ಮೆಂಟ್ ಮತ್ತು ತಿಂಗಳ ಖರ್ಚು ಸೇರಿಸಿ.', 'किस्त के अनुमान के लिए पढ़ने योग्य स्टेटमेंट और मासिक खर्च जोड़ें।'), tip: ADD_PROOF };
  }
  const emi = exampleInstalment(i.amountAsked);
  const cover = i.safeInstalment / emi;
  const points = cover >= 1 ? 1 : cover >= 0.75 ? 15 / 25 : cover >= 0.5 ? 8 / 25 : 0;
  const { ratePercent: rate, months } = SCORE_CONFIG.example;
  return {
    points,
    measured: true,
    reason: each((l) =>
      ({
        en: `The estimated instalment (${inr(i.safeInstalment!)} a month) covers the instalment for ${inr(i.amountAsked!)} (${inr(emi)} a month at ${rate}% over ${months} months) ${x(cover)} times.`,
        kn: `ಅಂದಾಜು ಕಂತು (ತಿಂಗಳಿಗೆ ${inr(i.safeInstalment!)}) ${inr(i.amountAsked!)} ಸಾಲದ ಕಂತನ್ನು (${rate}% ನಲ್ಲಿ ${months} ತಿಂಗಳಿಗೆ ತಿಂಗಳಿಗೆ ${inr(emi)}) ${x(cover)} ಪಟ್ಟು ಭರಿಸುತ್ತದೆ.`,
        hi: `अनुमानित किस्त (${inr(i.safeInstalment!)} महीना) ${inr(i.amountAsked!)} की किस्त (${rate}% पर ${months} महीने में ${inr(emi)} महीना) को ${x(cover)} गुना पूरा करती है।`,
      })[l],
    ),
    tip:
      cover >= 1
        ? null
        : t(
            'A smaller amount, or paying off a costly loan first, makes the instalment easier to carry.',
            'ಕಡಿಮೆ ಮೊತ್ತ, ಅಥವಾ ದುಬಾರಿ ಸಾಲವನ್ನು ಮೊದಲು ತೀರಿಸುವುದು, ಕಂತನ್ನು ಸುಲಭಗೊಳಿಸುತ್ತದೆ.',
            'कम रकम, या पहले महँगा कर्ज़ चुकाना, किस्त को आसान बनाता है।',
          ),
  };
}

function loanBurden(i: ScoreInputs): Omit<ScorePart, 'id' | 'weight'> {
  if (!i.loans.length) return { points: 1, measured: true, reason: t('No current loans.', 'ಈಗ ಯಾವುದೇ ಸಾಲವಿಲ್ಲ.', 'अभी कोई कर्ज़ नहीं।'), tip: null };
  const monthly = Math.round(i.loans.reduce((s, l) => s + yearlyCost(l), 0) / 12);
  const costliest = i.loans.reduce((a, b) => (yearlyRate(b) > yearlyRate(a) ? b : a));
  const rate = Math.round(yearlyRate(costliest) * 10) / 10;
  const costly =
    rate >= 24
      ? each((l) =>
          ({
            en: ` One loan costs ${rate}% a year (${inr(yearlyCost(costliest))} a year).`,
            kn: ` ಒಂದು ಸಾಲಕ್ಕೆ ವರ್ಷಕ್ಕೆ ${rate}% ಬಡ್ಡಿ (ವರ್ಷಕ್ಕೆ ${inr(yearlyCost(costliest))}).`,
            hi: ` एक कर्ज़ साल में ${rate}% पड़ता है (साल में ${inr(yearlyCost(costliest))})।`,
          })[l],
        )
      : t('', '', '');
  const tip =
    rate >= 24
      ? t(
          'Paying off the costliest loan first (for example with a bank or scheme loan) lowers what you pay each month.',
          'ಅತ್ಯಂತ ದುಬಾರಿ ಸಾಲವನ್ನು ಮೊದಲು ತೀರಿಸುವುದು (ಉದಾ. ಬ್ಯಾಂಕ್ ಅಥವಾ ಯೋಜನೆ ಸಾಲದಿಂದ) ತಿಂಗಳ ಖರ್ಚು ಕಡಿಮೆ ಮಾಡುತ್ತದೆ.',
          'सबसे महँगा कर्ज़ पहले चुकाने से (जैसे बैंक या योजना के कर्ज़ से) हर महीने का खर्च घटता है।',
        )
      : null;
  if (!i.monthlyIncome) {
    return {
      points: 7 / 15,
      measured: false,
      reason: each((l) => ({ en: `Current loans cost about ${inr(monthly)} a month in interest; income figures are needed to compare.`, kn: `ಈಗಿನ ಸಾಲಗಳಿಗೆ ತಿಂಗಳಿಗೆ ಸುಮಾರು ${inr(monthly)} ಬಡ್ಡಿ; ಹೋಲಿಸಲು ಆದಾಯದ ಅಂಕಿಗಳು ಬೇಕು.`, hi: `अभी के कर्ज़ों पर महीने में लगभग ${inr(monthly)} ब्याज; तुलना के लिए आमदनी के आँकड़े चाहिए।` })[l] + costly[l]),
      tip: tip ?? ADD_PROOF,
    };
  }
  const share = monthly / i.monthlyIncome;
  const points = share <= 0.05 ? 12 / 15 : share <= 0.1 ? 8 / 15 : share <= 0.2 ? 4 / 15 : 0;
  const pct = Math.round(share * 1000) / 10;
  return {
    points,
    measured: true,
    reason: each((l) => ({ en: `Interest on current loans is ${inr(monthly)} a month, ${pct}% of monthly income.`, kn: `ಈಗಿನ ಸಾಲಗಳ ಬಡ್ಡಿ ತಿಂಗಳಿಗೆ ${inr(monthly)}, ಮಾಸಿಕ ಆದಾಯದ ${pct}%.`, hi: `अभी के कर्ज़ों का ब्याज महीने में ${inr(monthly)}, मासिक आमदनी का ${pct}%।` })[l] + costly[l]),
    tip,
  };
}

function businessAge(i: ScoreInputs): Omit<ScorePart, 'id' | 'weight'> {
  if (i.businessStage === 'new') return { points: 0.2, measured: true, reason: t('The business has not started yet.', 'ವ್ಯಾಪಾರ ಇನ್ನೂ ಶುರುವಾಗಿಲ್ಲ.', 'कारोबार अभी शुरू नहीं हुआ।'), tip: null };
  if (i.businessAgeYears === null) return { points: 0, measured: false, reason: t('How long the business has run is not known yet.', 'ವ್ಯಾಪಾರ ಎಷ್ಟು ಕಾಲದಿಂದ ನಡೆಯುತ್ತಿದೆ ಎಂದು ಇನ್ನೂ ತಿಳಿದಿಲ್ಲ.', 'कारोबार कितने समय से चल रहा है, अभी पता नहीं।'), tip: null };
  const y = i.businessAgeYears;
  const points = y >= 3 ? 1 : y >= 1 ? 0.6 : 0.3;
  if (y < 1) return { points, measured: true, reason: t('The business has run for less than a year.', 'ವ್ಯಾಪಾರ ಒಂದು ವರ್ಷಕ್ಕಿಂತ ಕಡಿಮೆ ಕಾಲದಿಂದ ನಡೆಯುತ್ತಿದೆ.', 'कारोबार एक साल से कम समय से चल रहा है।'), tip: null };
  return { points, measured: true, reason: each((l) => ({ en: `The business has run for ${y} years.`, kn: `ವ್ಯಾಪಾರ ${y} ವರ್ಷಗಳಿಂದ ನಡೆಯುತ್ತಿದೆ.`, hi: `कारोबार ${y} साल से चल रहा है।` })[l]), tip: null };
}

function documentsReady(i: ScoreInputs): Omit<ScorePart, 'id' | 'weight'> {
  const { needed, done } = i.documents;
  if (needed === 0 || done >= needed) return { points: 1, measured: true, reason: t('All needed documents are added and checked.', 'ಬೇಕಾದ ಎಲ್ಲ ದಾಖಲೆಗಳನ್ನು ಸೇರಿಸಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ.', 'सभी ज़रूरी दस्तावेज़ जोड़े और जाँचे गए।'), tip: null };
  return {
    points: done / needed,
    measured: true,
    reason: each((l) => ({ en: `${done} of ${needed} needed documents are added and checked.`, kn: `ಬೇಕಾದ ${needed} ದಾಖಲೆಗಳಲ್ಲಿ ${done} ಸೇರಿಸಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ.`, hi: `${needed} ज़रूरी दस्तावेज़ों में से ${done} जोड़े और जाँचे गए।` })[l]),
    tip: t('Add the missing documents from the documents step.', 'ದಾಖಲೆಗಳ ಹಂತದಿಂದ ಉಳಿದ ದಾಖಲೆಗಳನ್ನು ಸೇರಿಸಿ.', 'दस्तावेज़ वाले चरण से बाकी दस्तावेज़ जोड़ें।'),
  };
}

function repaymentHistory(i: ScoreInputs): Omit<ScorePart, 'id' | 'weight'> {
  const total = i.repayments.onTime + i.repayments.late;
  if (!total) return { points: 0.5, measured: false, reason: t('No earlier loan through Saathi yet; this is not held against you.', 'ಸಾಥಿ ಮೂಲಕ ಹಿಂದಿನ ಸಾಲ ಇನ್ನೂ ಇಲ್ಲ; ಇದು ನಿಮ್ಮ ವಿರುದ್ಧವಲ್ಲ.', 'साथी के ज़रिए पहले कोई कर्ज़ नहीं; यह आपके ख़िलाफ़ नहीं गिना जाता।'), tip: null };
  return {
    points: i.repayments.onTime / total,
    measured: true,
    reason: each((l) => ({ en: `${i.repayments.onTime} of ${total} earlier repayment checks were on time.`, kn: `ಹಿಂದಿನ ${total} ಮರುಪಾವತಿ ಪರಿಶೀಲನೆಗಳಲ್ಲಿ ${i.repayments.onTime} ಸಮಯಕ್ಕೆ ಇದ್ದವು.`, hi: `पहले की ${total} चुकौती जाँचों में से ${i.repayments.onTime} समय पर थीं।` })[l]),
    tip: null,
  };
}

const PARTS: Record<ScoreInputId, (i: ScoreInputs) => Omit<ScorePart, 'id' | 'weight'>> = {
  income_trust: incomeTrust,
  income_steadiness: steadiness,
  instalment_cover: instalmentCover,
  existing_loan_burden: loanBurden,
  business_age: businessAge,
  documents_complete: documentsReady,
  repayment_history: repaymentHistory,
};

/** Scores the inputs (checked again by the proxy guard). Points per part are rounded to one decimal; the score to a whole number. */
export function scoreReadiness(inputs: ScoreInputs): ReadinessScore {
  guardInputs(inputs);
  const parts = SCORE_CONFIG.inputs.map((def): ScorePart => {
    const p = PARTS[def.id](inputs);
    return { id: def.id, weight: WEIGHT_OF[def.id], ...p, points: Math.round(p.points * def.weight * 10) / 10 };
  });
  const score = Math.round(parts.reduce((s, p) => s + p.points, 0));
  return { version: SCORE_CONFIG.version, calibrated: false, score, band: bandOf(score), parts, label: NOT_CALIBRATED, notADecision: NOT_A_DECISION };
}
