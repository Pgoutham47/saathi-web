import type { Text } from '../profile/facts.js';

/**
 * The readiness score's published method: its inputs, fixed weights and point bands. Version 1 is NOT calibrated: the
 * weights are a reasoned starting point, not fitted to repayments. Once enough repayment outcomes exist (Phase 4 records
 * them at 3, 6 and 12 months), the calibration report checks the bands against what actually happened.
 *
 * Any change to a weight or a band is a new version: change `version`, keep the old one in CHANGELOG below, and the public
 * page (/score) shows the new one. The score is a guide for the applicant and a summary for the lender. It never decides
 * eligibility (the rules engine does), never rejects anyone, and never uses gender, caste, religion, region or name.
 */

const t = (en: string, kn: string, hi: string): Text => ({ en, kn, hi });

export const SCORE_INPUT_IDS = ['income_trust', 'income_steadiness', 'instalment_cover', 'existing_loan_burden', 'business_age', 'documents_complete', 'repayment_history'] as const;
export type ScoreInputId = (typeof SCORE_INPUT_IDS)[number];

export interface ScoreInputDef {
  id: ScoreInputId;
  /** Points out of 100. */
  weight: number;
  name: Text;
  /** What it measures, in plain words. */
  measures: Text;
  /** How points are given (the bands), in plain words. */
  bands: Text;
  /** Why this input is not, and does not stand in for, gender, caste, religion or region (published). */
  whyNotProxy: string;
  /** Where the value comes from. */
  source: string;
}

export interface ScoreConfig {
  version: string;
  publishedOn: string;
  calibrated: boolean;
  bandCuts: { ready: number; gettingThere: number };
  example: { ratePercent: number; months: number };
  inputs: ScoreInputDef[];
}

export const SCORE_CONFIG: ScoreConfig = {
  version: '2026-12-v1',
  publishedOn: '2026-12-07',
  calibrated: false,
  /** Score at or above `ready` is "ready", at or above `gettingThere` is "getting there", below is "needs work". */
  bandCuts: { ready: 70, gettingThere: 40 },
  /** Example loan terms to turn the amount asked into a monthly instalment (same as the income step's). */
  example: { ratePercent: 12, months: 36 },
  inputs: [
    {
      id: 'income_trust',
      weight: 20,
      name: t('How far the income proof can be trusted', 'ಆದಾಯ ಪುರಾವೆಯ ವಿಶ್ವಾಸಾರ್ಹತೆ', 'आमदनी के सबूत पर कितना भरोसा'),
      measures: t(
        'The trust level of the income proof: a bank-signed statement is high, a statement that cannot be checked is lower.',
        'ಆದಾಯ ಪುರಾವೆಯ ವಿಶ್ವಾಸಾರ್ಹತೆ ಮಟ್ಟ: ಬ್ಯಾಂಕ್ ಸಹಿ ಇರುವ ಸ್ಟೇಟ್‌ಮೆಂಟ್ ಹೆಚ್ಚು, ಪರಿಶೀಲಿಸಲಾಗದ ಸ್ಟೇಟ್‌ಮೆಂಟ್ ಕಡಿಮೆ.',
        'आमदनी के सबूत का भरोसे का स्तर: बैंक के हस्ताक्षर वाला स्टेटमेंट ऊँचा, जिसे जाँचा न जा सके वह कम।',
      ),
      bands: t('High 20 · Medium 14 · Low 7 · none or not usable 0', 'ಹೆಚ್ಚು 20 · ಮಧ್ಯಮ 14 · ಕಡಿಮೆ 7 · ಇಲ್ಲ ಅಥವಾ ಬಳಸಲಾಗದು 0', 'ऊँचा 20 · मध्यम 14 · कम 7 · नहीं या इस्तेमाल लायक नहीं 0'),
      whyNotProxy:
        'Comes only from checks on the statement file itself (signature, dates, totals, account number). It does not read who the person is, where they live or which bank they use.',
      source: 'Income proof (Phase 2): trust level',
    },
    {
      id: 'income_steadiness',
      weight: 15,
      name: t('How steady the income is', 'ಆದಾಯ ಎಷ್ಟು ಸ್ಥಿರ', 'आमदनी कितनी स्थिर है'),
      measures: t(
        'The weakest month compared with a usual month.',
        'ಅತ್ಯಂತ ಕಡಿಮೆ ಆದಾಯದ ತಿಂಗಳು ಸಾಮಾನ್ಯ ತಿಂಗಳಿಗೆ ಹೋಲಿಸಿದರೆ.',
        'सबसे कमज़ोर महीना, आम महीने की तुलना में।',
      ),
      bands: t(
        'Weakest month at least 80% of a usual month 15 · 60% 10 · 40% 6 · less 2 · no figures 0',
        'ಕಡಿಮೆ ತಿಂಗಳು ಸಾಮಾನ್ಯ ತಿಂಗಳ ಕನಿಷ್ಠ 80% 15 · 60% 10 · 40% 6 · ಕಡಿಮೆ 2 · ಅಂಕಿಗಳಿಲ್ಲ 0',
        'कमज़ोर महीना आम महीने का कम से कम 80% 15 · 60% 10 · 40% 6 · कम 2 · आँकड़े नहीं 0',
      ),
      whyNotProxy: 'A ratio of two money figures from the statement. Seasonal work in any district or by anyone gives the same ratio for the same pattern.',
      source: 'Income proof (Phase 2): weakest month and monthly income',
    },
    {
      id: 'instalment_cover',
      weight: 25,
      name: t('Can the instalment be paid', 'ಕಂತು ಕಟ್ಟಲು ಸಾಧ್ಯವೇ', 'क्या किस्त भरी जा सकती है'),
      measures: t(
        'The estimated monthly instalment (using receipts, expenses and current loans) against the instalment for the amount asked.',
        'ಅಂದಾಜು ಮಾಸಿಕ ಕಂತು (ಜಮೆ, ಖರ್ಚು ಮತ್ತು ಈಗಿನ ಸಾಲಗಳನ್ನು ಪರಿಗಣಿಸಿ) ಕೇಳಿದ ಮೊತ್ತದ ಕಂತಿಗೆ ಹೋಲಿಸಿದರೆ.',
        'अनुमानित मासिक किस्त (जमा, खर्च और मौजूदा कर्ज़ों के आधार पर) माँगी गई रकम की किस्त की तुलना में।',
      ),
      bands: t(
        'Covers it fully 25 · three quarters 15 · half 8 · less 0',
        'ಪೂರ್ತಿ ಸಾಕು 25 · ಮುಕ್ಕಾಲು 15 · ಅರ್ಧ 8 · ಕಡಿಮೆ 0',
        'पूरी तरह 25 · तीन-चौथाई 15 · आधी 8 · कम 0',
      ),
      whyNotProxy: 'Money figures only: income from the statement, the cost of current loans and the amount asked. The kind of lender of a current loan is never read.',
      source: 'Income proof and expenses: estimated instalment; amount asked (interview)',
    },
    {
      id: 'existing_loan_burden',
      weight: 15,
      name: t('Cost of current loans', 'ಈಗಿನ ಸಾಲಗಳ ಖರ್ಚು', 'अभी के कर्ज़ों का खर्च'),
      measures: t(
        'The interest on current loans each month, as a share of monthly income.',
        'ಈಗಿನ ಸಾಲಗಳ ತಿಂಗಳ ಬಡ್ಡಿ, ಮಾಸಿಕ ಆದಾಯದ ಪಾಲಾಗಿ.',
        'अभी के कर्ज़ों का महीने का ब्याज, मासिक आमदनी के हिस्से के रूप में।',
      ),
      bands: t(
        'No loans 15 · up to 5% of income 12 · 10% 8 · 20% 4 · more 0 · loans but no income figures yet 7',
        'ಸಾಲವಿಲ್ಲ 15 · ಆದಾಯದ 5% ವರೆಗೆ 12 · 10% 8 · 20% 4 · ಹೆಚ್ಚು 0 · ಸಾಲವಿದೆ ಆದರೆ ಆದಾಯದ ಅಂಕಿ ಇನ್ನೂ ಇಲ್ಲ 7',
        'कोई कर्ज़ नहीं 15 · आमदनी का 5% तक 12 · 10% 8 · 20% 4 · ज़्यादा 0 · कर्ज़ है पर आमदनी के आँकड़े अभी नहीं 7',
      ),
      whyNotProxy:
        'Uses only each loan’s amount and interest rate. Who gave the loan (moneylender, self-help group, bank) is never read, because self-help group loans would stand in for gender.',
      source: 'Current loans (interview): amount and rate only',
    },
    {
      id: 'business_age',
      weight: 10,
      name: t('How long the business has run', 'ವ್ಯಾಪಾರ ಎಷ್ಟು ಕಾಲದಿಂದ ನಡೆಯುತ್ತಿದೆ', 'कारोबार कितने समय से चल रहा है'),
      measures: t('Years the business has been running.', 'ವ್ಯಾಪಾರ ನಡೆಯುತ್ತಿರುವ ವರ್ಷಗಳು.', 'कारोबार चलते हुए साल।'),
      bands: t(
        '3 years or more 10 · 1–2 years 6 · under a year 3 · not started yet 2',
        '3 ಅಥವಾ ಹೆಚ್ಚು ವರ್ಷ 10 · 1–2 ವರ್ಷ 6 · ಒಂದು ವರ್ಷಕ್ಕಿಂತ ಕಡಿಮೆ 3 · ಇನ್ನೂ ಶುರುವಾಗಿಲ್ಲ 2',
        '3 साल या ज़्यादा 10 · 1–2 साल 6 · एक साल से कम 3 · अभी शुरू नहीं 2',
      ),
      whyNotProxy:
        'A count of years. The kind of work and traditional trade are never read, because some trades are linked to caste or to women. Its spread is checked against gender, caste and region every month.',
      source: 'Interview: business running or new, years running',
    },
    {
      id: 'documents_complete',
      weight: 10,
      name: t('Documents ready', 'ದಾಖಲೆಗಳು ಸಿದ್ಧ', 'दस्तावेज़ तैयार'),
      measures: t('Share of the needed documents that are added and checked.', 'ಬೇಕಾದ ದಾಖಲೆಗಳಲ್ಲಿ ಸೇರಿಸಿ ಪರಿಶೀಲಿಸಿದ ಪಾಲು.', 'ज़रूरी दस्तावेज़ों में से जोड़े और जाँचे गए हिस्सा।'),
      bands: t('All 10 · otherwise in proportion', 'ಎಲ್ಲವೂ 10 · ಇಲ್ಲದಿದ್ದರೆ ಅನುಪಾತದಲ್ಲಿ', 'सभी 10 · वरना अनुपात में'),
      whyNotProxy:
        'Caste and rural certificates are left out of the count, so a scheme that asks for them does not change this input. A sent file always has every needed document.',
      source: 'Documents (Phase 3): checklist, without caste and rural certificates',
    },
    {
      id: 'repayment_history',
      weight: 5,
      name: t('Earlier repayments through Saathi', 'ಸಾಥಿ ಮೂಲಕ ಹಿಂದಿನ ಮರುಪಾವತಿ', 'साथी के ज़रिए पहले की चुकौती'),
      measures: t(
        'Repayments recorded at 3, 6 and 12 months on earlier loans through Saathi, with the applicant’s consent.',
        'ಸಾಥಿ ಮೂಲಕ ಹಿಂದಿನ ಸಾಲಗಳ 3, 6, 12 ತಿಂಗಳ ಮರುಪಾವತಿ ದಾಖಲೆ, ಅರ್ಜಿದಾರರ ಒಪ್ಪಿಗೆಯೊಂದಿಗೆ.',
        'साथी के ज़रिए पहले के कर्ज़ों की 3, 6, 12 महीने की चुकौती, आवेदक की सहमति से।',
      ),
      bands: t(
        'Share on time × 5 · no record yet 2.5 (a first loan is not held against anyone)',
        'ಸಮಯಕ್ಕೆ ಕಟ್ಟಿದ ಪಾಲು × 5 · ದಾಖಲೆ ಇನ್ನೂ ಇಲ್ಲ 2.5 (ಮೊದಲ ಸಾಲ ಯಾರ ವಿರುದ್ಧವೂ ಅಲ್ಲ)',
        'समय पर चुकाया हिस्सा × 5 · अभी कोई रिकॉर्ड नहीं 2.5 (पहला कर्ज़ किसी के ख़िलाफ़ नहीं गिना जाता)',
      ),
      whyNotProxy: 'Counts of on-time and late checkpoints only. Records before the file was sent are used, never later ones.',
      source: 'Repayment records (Phase 4)',
    },
  ],
};

/** Earlier versions, newest first. Kept so old reports say which method they used. */
export const CHANGELOG: { version: string; on: string; change: string }[] = [{ version: '2026-12-v1', on: '2026-12-07', change: 'First version, fixed weights, not yet calibrated.' }];

export const WEIGHT_OF = Object.fromEntries(SCORE_CONFIG.inputs.map((i) => [i.id, i.weight])) as Record<ScoreInputId, number>;
