import { createHash } from 'node:crypto';
import type { ApplicationChoice, Language } from '../db/schema.js';
import { maskedAadhaar } from '../documents/aadhaar.js';
import type { checklistState } from '../documents/checklist.js';
import type { DocumentRow } from '../documents/documents.repository.js';
import { KIND_LABELS as KIND_NAMES } from '../documents/kinds.js';
import { compareWithBank } from '../interview/loan-cost.js';
import type { ExistingLoan } from '../interview/interview.repository.js';
import { displayValue, FACT_BY_KEY, FACTS, type FactKey, type Facts, type Text } from '../profile/facts.js';
import type { SchemeData } from '../schemes/scheme.schema.js';
import type { FileIncome } from './income.js';
import type { FileIncomeStory } from './income-story.js';
import { groupFileSection, type GroupFileInfo } from '../groups/group-file.js';

const t = (en: string, kn: string, hi: string): Text => ({ en, kn, hi });
const same = (s: string): Text => ({ en: s, kn: s, hi: s });
const rupees = (n: number) => same(`₹${n.toLocaleString('en-IN')}`);
const each = (f: (lang: Language) => string): Text => ({ en: f('en'), kn: f('kn'), hi: f('hi') });

export interface FileField {
  label: Text;
  value: Text;
  /** missing: shown in red; masked: an Aadhaar number with only its last 4 digits. */
  note?: 'missing' | 'masked' | 'checked';
}

export interface FileSection {
  id: 'applicant' | 'path' | 'loan' | 'business' | 'udyam' | 'loans' | 'income' | 'income_story' | 'documents' | 'group';
  title: Text;
  fields: FileField[];
}

export interface FileInputs {
  applicationId: string;
  applicant: { name: string | null; phone: string | null };
  choice: ApplicationChoice;
  scheme?: { versionId: string; data: SchemeData };
  facts: Facts;
  loans: ExistingLoan[];
  checklist: ReturnType<typeof checklistState<DocumentRow>>;
  udyam: { status: 'registered' | 'not_registered'; number: string | null } | null;
  income: FileIncome | null;
  /** Phase 6: the group, when the applicant is an SHG or group enterprise. */
  group?: GroupFileInfo | null;
  /** The income detective's finished story about the proof as it is now (the agent team). */
  story?: FileIncomeStory | null;
}

/** Facts that go on the application, with a short form label. Field-research questions stay out. */
const FACT_LABELS: Partial<Record<FactKey, Text>> = {
  business_stage: t('Business', 'ವ್ಯಾಪಾರ', 'कारोबार'),
  activity_sector: t('Kind of work', 'ಕೆಲಸದ ವಿಧ', 'काम का प्रकार'),
  activity: t('What the business does', 'ವ್ಯಾಪಾರ ಏನು ಮಾಡುತ್ತದೆ', 'कारोबार क्या करता है'),
  traditional_trade: t('Traditional trade', 'ಸಾಂಪ್ರದಾಯಿಕ ಕಸುಬು', 'पारंपरिक काम'),
  business_age_years: t('Years running', 'ಎಷ್ಟು ವರ್ಷಗಳಿಂದ', 'कितने साल से'),
  district: t('District', 'ಜಿಲ್ಲೆ', 'ज़िला'),
  area: t('Village or town', 'ಹಳ್ಳಿ ಅಥವಾ ಪಟ್ಟಣ', 'गाँव या शहर'),
  gender: t('Gender', 'ಲಿಂಗ', 'लिंग'),
  age: t('Age', 'ವಯಸ್ಸು', 'उम्र'),
  social_category: t('Category', 'ವರ್ಗ', 'वर्ग'),
  is_minority: t('Religious minority', 'ಧಾರ್ಮಿಕ ಅಲ್ಪಸಂಖ್ಯಾತ', 'धार्मिक अल्पसंख्यक'),
  loan_default: t('Ever defaulted on a loan', 'ಎಂದಾದರೂ ಸಾಲ ಡೀಫಾಲ್ಟ್', 'कभी कर्ज़ डिफ़ॉल्ट'),
  govt_scheme_loan_5y: t('Government scheme loan in the last 5 years', 'ಕಳೆದ 5 ವರ್ಷಗಳಲ್ಲಿ ಸರ್ಕಾರಿ ಯೋಜನೆ ಸಾಲ', 'पिछले 5 साल में सरकारी योजना कर्ज़'),
  govt_employee_family: t('Government job in the family', 'ಕುಟುಂಬದಲ್ಲಿ ಸರ್ಕಾರಿ ನೌಕರಿ', 'परिवार में सरकारी नौकरी'),
  family_trade: t('Learned the trade in the family', 'ಕಸುಬನ್ನು ಕುಟುಂಬದಲ್ಲಿ ಕಲಿತದ್ದು', 'काम परिवार में सीखा'),
  vendor_proof: t('Vending certificate', 'ಮಾರಾಟ ಪ್ರಮಾಣಪತ್ರ', 'वेंडिंग प्रमाणपत्र'),
  first_business: t('First business', 'ಮೊದಲ ವ್ಯಾಪಾರ', 'पहला कारोबार'),
  education: t('Education', 'ವಿದ್ಯಾಭ್ಯಾಸ', 'पढ़ाई'),
  family_income: t('Family income in a year', 'ಕುಟುಂಬದ ವರ್ಷದ ಆದಾಯ', 'परिवार की सालाना आमदनी'),
  got_govt_subsidy_before: t('Got a government subsidy before', 'ಹಿಂದೆ ಸರ್ಕಾರಿ ಸಬ್ಸಿಡಿ ಪಡೆದದ್ದು', 'पहले सरकारी सब्सिडी मिली'),
  mudra_tarun_repaid: t('Repaid a MUDRA Tarun loan', 'ಮುದ್ರಾ ತರುಣ್ ಸಾಲ ತೀರಿಸಿದ್ದು', 'मुद्रा तरुण कर्ज़ चुकाया'),
};

const YEARS = t(' years', ' ವರ್ಷ', ' साल');

function factValue(key: FactKey, value: Facts[FactKey]): Text {
  const def = FACT_BY_KEY.get(key);
  return each((lang) => displayValue(key, value!, lang) + (def?.unit === 'years' ? YEARS[lang] : ''));
}

const LENDERS: Record<ExistingLoan['lenderType'], Text> = {
  moneylender: t('Moneylender', 'ಲೇವಾದೇವಿಗಾರ', 'साहूकार'),
  shg: t('Self-help group', 'ಸ್ವಸಹಾಯ ಸಂಘ', 'स्वयं सहायता समूह'),
  bank: t('Bank', 'ಬ್ಯಾಂಕ್', 'बैंक'),
  mfi: t('Microfinance', 'ಮೈಕ್ರೋಫೈನಾನ್ಸ್', 'माइक्रोफ़ाइनेंस'),
  family_friends: t('Family or friends', 'ಕುಟುಂಬ ಅಥವಾ ಸ್ನೇಹಿತರು', 'परिवार या दोस्त'),
  other: t('Other', 'ಇತರೆ', 'अन्य'),
};

/** The kind of loan that fits the purpose (product plan, section on the plain bank loan). */
function loanType(purpose: unknown): Text {
  if (purpose === 'stock') return t('Working-capital loan (to run the business)', 'ದುಡಿಯುವ ಬಂಡವಾಳ ಸಾಲ (ವ್ಯಾಪಾರ ನಡೆಸಲು)', 'कार्यशील पूँजी कर्ज़ (कारोबार चलाने के लिए)');
  return t('Term loan (to buy machines, equipment or set up)', 'ಅವಧಿ ಸಾಲ (ಯಂತ್ರ, ಉಪಕರಣ ಖರೀದಿ ಅಥವಾ ಸ್ಥಾಪನೆಗೆ)', 'टर्म लोन (मशीन, उपकरण ख़रीदने या लगाने के लिए)');
}

/** The credit guarantee the lender can use, so collateral may not be needed. */
function guarantee(choice: ApplicationChoice): Text | null {
  if (choice.schemeId === 'mudra') {
    return t(
      'The bank can cover this loan under CGFMU (the MUDRA credit guarantee), so no collateral is needed.',
      'ಬ್ಯಾಂಕ್ ಈ ಸಾಲವನ್ನು CGFMU (ಮುದ್ರಾ ಸಾಲ ಖಾತರಿ) ಅಡಿಯಲ್ಲಿ ರಕ್ಷಿಸಬಹುದು, ಆದ್ದರಿಂದ ಜಾಮೀನು ಬೇಕಿಲ್ಲ.',
      'बैंक इस कर्ज़ को CGFMU (मुद्रा क्रेडिट गारंटी) में कवर कर सकता है, इसलिए गारंटी (कोलैटरल) की ज़रूरत नहीं।',
    );
  }
  if (choice.path === 'bank_loan' || choice.schemeId === 'pmegp' || choice.schemeId === 'stand-up-india') {
    return t(
      'For a micro or small business, the bank can cover this loan under CGTMSE, so collateral may not be needed. Udyam registration helps.',
      'ಸೂಕ್ಷ್ಮ ಅಥವಾ ಸಣ್ಣ ವ್ಯಾಪಾರಕ್ಕೆ, ಬ್ಯಾಂಕ್ ಈ ಸಾಲವನ್ನು CGTMSE ಅಡಿಯಲ್ಲಿ ರಕ್ಷಿಸಬಹುದು, ಆದ್ದರಿಂದ ಜಾಮೀನು ಬೇಕಾಗದಿರಬಹುದು. ಉದ್ಯಮ್ ನೋಂದಣಿ ಸಹಾಯ ಮಾಡುತ್ತದೆ.',
      'सूक्ष्म या छोटे कारोबार के लिए बैंक इस कर्ज़ को CGTMSE में कवर कर सकता है, इसलिए गारंटी की ज़रूरत न पड़े। उद्यम पंजीकरण मदद करता है।',
    );
  }
  return null;
}

const TRUST = t('Trust level', 'ವಿಶ್ವಾಸಾರ್ಹತೆ ಮಟ್ಟ', 'भरोसे का स्तर');
const TRUST_LEVELS: Record<NonNullable<FileIncome['trust']>, Text> = {
  high: t('High', 'ಹೆಚ್ಚು', 'ऊँचा'),
  medium: t('Medium', 'ಮಧ್ಯಮ', 'मध्यम'),
  low: t('Low', 'ಕಡಿಮೆ', 'कम'),
  not_usable: t('Not usable yet', 'ಇನ್ನೂ ಬಳಸಲಾಗದು', 'अभी इस्तेमाल लायक नहीं'),
};
const INCOME_PROOF = t('Income proof', 'ಆದಾಯ ಪುರಾವೆ', 'आमदनी का सबूत');

export const MISSING = t('Missing', 'ಇನ್ನೂ ಇಲ್ಲ', 'अभी नहीं है');
export const INCOME_NOT_ADDED = t('Income proof not added yet', 'ಆದಾಯ ಪುರಾವೆ ಇನ್ನೂ ಸೇರಿಸಿಲ್ಲ', 'आमदनी का सबूत अभी नहीं जोड़ा');

function incomeFields(income: FileIncome | null): FileField[] {
  if (!income) return [{ label: INCOME_PROOF, value: INCOME_NOT_ADDED, note: 'missing' }];
  const fields: FileField[] = [];
  if (income.status === 'photos_only') {
    fields.push({ label: INCOME_PROOF, value: t('Photos only, no statement yet', 'ಫೋಟೋಗಳು ಮಾತ್ರ, ಸ್ಟೇಟ್‌ಮೆಂಟ್ ಇನ್ನೂ ಇಲ್ಲ', 'सिर्फ़ फ़ोटो, स्टेटमेंट अभी नहीं') });
  }
  if (income.monthlyIncome !== null) fields.push({ label: t('Income in a month', 'ತಿಂಗಳ ಆದಾಯ', 'महीने की आमदनी'), value: rupees(income.monthlyIncome) });
  if (income.weakestMonth) {
    const { month, income: amount } = income.weakestMonth;
    fields.push({ label: t('Weakest month', 'ಕಡಿಮೆ ಆದಾಯದ ತಿಂಗಳು', 'सबसे कमज़ोर महीना'), value: same(`₹${amount.toLocaleString('en-IN')} (${month})`) });
  }
  if (income.monthlyExpenses != null) fields.push({ label: t('Monthly expenses reported by applicant', 'ಅರ್ಜಿದಾರರು ತಿಳಿಸಿದ ತಿಂಗಳ ಖರ್ಚು', 'आवेदक के बताए मासिक खर्च'), value: rupees(income.monthlyExpenses) });
  if (income.safeInstalment !== null) fields.push({ label: t('Estimated monthly instalment', 'ಅಂದಾಜು ಮಾಸಿಕ ಕಂತು', 'अनुमानित मासिक किस्त'), value: rupees(income.safeInstalment) });
  if (income.safeLoanAmount !== null) fields.push({ label: t('Example loan amount', 'ಉದಾಹರಣೆ ಸಾಲದ ಮೊತ್ತ', 'उदाहरण ऋण राशि'), value: rupees(income.safeLoanAmount) });
  if (income.trust) fields.push({ label: TRUST, value: TRUST_LEVELS[income.trust] });
  return fields;
}

const STRENGTH: Record<FileIncomeStory['points'][number]['strength'], Text> = {
  strong: t('Strong proof', 'ಬಲವಾದ ಪುರಾವೆ', 'पक्का सबूत'),
  medium: t('Some proof', 'ಸ್ವಲ್ಪ ಪುರಾವೆ', 'कुछ सबूत'),
  weak: t('Weak proof', 'ದುರ್ಬಲ ಪುರಾವೆ', 'कमज़ोर सबूत'),
};
const STORY_NOTE = t(
  "Written by Saathi's AI from the statements and photos, with the owner's answers. It may be wrong: check it against the statements. The figures in the Income section come from Saathi's fixed rules, not from the AI.",
  'ಸ್ಟೇಟ್‌ಮೆಂಟ್ ಮತ್ತು ಫೋಟೋಗಳಿಂದ, ಮಾಲೀಕರ ಉತ್ತರಗಳೊಂದಿಗೆ ಸಾಥಿಯ AI ಬರೆದದ್ದು. ಇದು ತಪ್ಪಾಗಿರಬಹುದು: ಸ್ಟೇಟ್‌ಮೆಂಟ್‌ಗಳೊಂದಿಗೆ ಹೋಲಿಸಿ ನೋಡಿ. ಆದಾಯ ವಿಭಾಗದ ಅಂಕಿಗಳು ಸಾಥಿಯ ನಿಗದಿತ ನಿಯಮಗಳಿಂದ ಬಂದವು, AI ಇಂದ ಅಲ್ಲ.',
  'साथी के AI ने स्टेटमेंट और फ़ोटो से, मालिक के जवाबों के साथ लिखा। यह ग़लत हो सकता है: स्टेटमेंट से मिलाकर देखें। आमदनी वाले हिस्से के आँकड़े साथी के तय नियमों से हैं, AI से नहीं।',
);

/** The detective's story as file fields: English for the bank, the owner's language where they read it. */
function storyFields(story: FileIncomeStory): FileField[] {
  const said = (s: { en: string; local: string }): Text => ({ en: s.en, kn: story.language === 'kn' ? s.local : s.en, hi: story.language === 'hi' ? s.local : s.en });
  return [
    { label: t('In short', 'ಸಂಕ್ಷಿಪ್ತವಾಗಿ', 'संक्षेप में'), value: said(story.summary) },
    ...story.points.map((p) => ({ label: STRENGTH[p.strength], value: said(p.claim) })),
    ...story.concerns.map((c) => ({ label: t('A bank may ask', 'ಬ್ಯಾಂಕ್ ಕೇಳಬಹುದು', 'बैंक पूछ सकता है'), value: said(c.text) })),
    ...story.answers.map((a) => ({ label: said(a.question), value: each((lang) => `${t("Owner's answer", 'ಮಾಲೀಕರ ಉತ್ತರ', 'मालिक का जवाब')[lang]}: ${a.answer}`) })),
    { label: t('Note', 'ಸೂಚನೆ', 'ध्यान दें'), value: STORY_NOTE },
  ];
}

/** Everything in one place, in the order a scheme or lender's form asks for it. */
export function buildFile(input: FileInputs) {
  const { choice, facts, scheme } = input;
  const pathName = choice.path === 'bank_loan' ? t('A plain bank loan', 'ಸಾಮಾನ್ಯ ಬ್ಯಾಂಕ್ ಸಾಲ', 'सामान्य बैंक कर्ज़') : (scheme?.data.name ?? same(choice.schemeId ?? ''));
  const guaranteeNote = guarantee(choice);
  const group = input.group ? groupFileSection(input.group) : null;

  const sections: FileSection[] = [
    {
      id: 'applicant',
      title: t('About you', 'ನಿಮ್ಮ ಬಗ್ಗೆ', 'आपके बारे में'),
      fields: [
        { label: t('Name', 'ಹೆಸರು', 'नाम'), value: input.applicant.name ? same(input.applicant.name) : MISSING, note: input.applicant.name ? undefined : 'missing' },
        { label: t('Mobile', 'ಮೊಬೈಲ್', 'मोबाइल'), value: same(input.applicant.phone ? `••••••${input.applicant.phone.slice(-4)}` : '—') },
      ],
    },
    {
      id: 'path',
      title: t('What you are applying for', 'ನೀವು ಯಾವುದಕ್ಕೆ ಅರ್ಜಿ ಹಾಕುತ್ತಿದ್ದೀರಿ', 'आप किसके लिए आवेदन कर रहे हैं'),
      fields: [
        { label: t('Scheme or loan', 'ಯೋಜನೆ ಅಥವಾ ಸಾಲ', 'योजना या कर्ज़'), value: pathName },
        ...(scheme ? [{ label: t('Run by', 'ನಡೆಸುವವರು', 'चलाने वाले'), value: scheme.data.runBy }, { label: t('What you get', 'ನಿಮಗೆ ಸಿಗುವುದು', 'आपको क्या मिलेगा'), value: scheme.data.benefit }] : []),
        { label: t('Loan type', 'ಸಾಲದ ವಿಧ', 'कर्ज़ का प्रकार'), value: loanType(facts.loan_purpose) },
        ...(guaranteeNote ? [{ label: t('Guarantee', 'ಖಾತರಿ', 'गारंटी'), value: guaranteeNote }] : []),
      ],
    },
    {
      id: 'loan',
      title: t('The loan', 'ಸಾಲ', 'कर्ज़'),
      fields: [
        { label: t('Amount', 'ಮೊತ್ತ', 'रक़म'), value: typeof facts.loan_amount === 'number' ? rupees(facts.loan_amount) : MISSING },
        ...(typeof facts.funding_deadline === 'string' ? [{ label: t('Money needed by', 'ಹಣ ಬೇಕಾದ ದಿನಾಂಕ', 'पैसे की ज़रूरत की तारीख'), value: same(facts.funding_deadline) }] : []),
        { label: t('For', 'ಯಾವುದಕ್ಕೆ', 'किसलिए'), value: facts.loan_purpose !== undefined ? factValue('loan_purpose', facts.loan_purpose) : MISSING },
      ],
    },
    {
      id: 'business',
      title: t('You and your business', 'ನೀವು ಮತ್ತು ನಿಮ್ಮ ವ್ಯಾಪಾರ', 'आप और आपका कारोबार'),
      fields: FACTS.filter((f) => FACT_LABELS[f.key] && facts[f.key] !== undefined).map((f) => ({ label: FACT_LABELS[f.key]!, value: factValue(f.key, facts[f.key]) })),
    },
    {
      id: 'udyam',
      title: t('Udyam registration', 'ಉದ್ಯಮ್ ನೋಂದಣಿ', 'उद्यम पंजीकरण'),
      fields: [
        {
          label: t('Udyam number', 'ಉದ್ಯಮ್ ಸಂಖ್ಯೆ', 'उद्यम नंबर'),
          value:
            input.udyam?.status === 'registered' && input.udyam.number
              ? same(input.udyam.number)
              : input.udyam?.status === 'not_registered'
                ? t('Not registered yet', 'ಇನ್ನೂ ನೋಂದಣಿ ಆಗಿಲ್ಲ', 'अभी पंजीकरण नहीं हुआ')
                : t('Not given', 'ನೀಡಿಲ್ಲ', 'नहीं दिया'),
        },
      ],
    },
    {
      id: 'loans',
      title: t('Loans you have now', 'ಈಗಿರುವ ಸಾಲಗಳು', 'अभी के कर्ज़'),
      fields: input.loans.length
        ? input.loans.map((l) => {
            const cost = compareWithBank(l);
            const rate = l.rateBasisPoints / 100;
            return {
              label: LENDERS[l.lenderType],
              value: each((lang) => {
                const amount = `₹${l.amount.toLocaleString('en-IN')}`;
                const yearly = `₹${cost.yearlyCost.toLocaleString('en-IN')}`;
                if (lang === 'kn') return `${amount}, ${l.ratePeriod === 'month' ? 'ತಿಂಗಳಿಗೆ' : 'ವರ್ಷಕ್ಕೆ'} ${rate}% (ವರ್ಷಕ್ಕೆ ಸುಮಾರು ${yearly})`;
                if (lang === 'hi') return `${amount}, ${rate}% ${l.ratePeriod === 'month' ? 'महीना' : 'साल'} (साल में लगभग ${yearly})`;
                return `${amount} at ${rate}% a ${l.ratePeriod} (about ${yearly} a year)`;
              }),
            };
          })
        : [{ label: t('Current loans', 'ಈಗಿನ ಸಾಲಗಳು', 'अभी के कर्ज़'), value: t('None', 'ಇಲ್ಲ', 'कोई नहीं') }],
    },
    { id: 'income', title: t('Income', 'ಆದಾಯ', 'आमदनी'), fields: incomeFields(input.income) },
    ...(input.story ? [{ id: 'income_story' as const, title: t('How the business earns', 'ವ್ಯಾಪಾರ ಹೇಗೆ ಗಳಿಸುತ್ತದೆ', 'कारोबार कैसे कमाता है'), fields: storyFields(input.story) }] : []),
    {
      id: 'documents',
      title: t('Documents', 'ದಾಖಲೆಗಳು', 'दस्तावेज़'),
      fields: input.checklist.map((item): FileField => {
        if (item.status === 'income_step') {
          return { label: item.requirement.label, value: input.income ? t('Added with the income proof', 'ಆದಾಯ ಪುರಾವೆಯೊಂದಿಗೆ ಸೇರಿಸಲಾಗಿದೆ', 'आमदनी के सबूत के साथ जोड़ा गया') : INCOME_NOT_ADDED, note: input.income ? undefined : 'missing' };
        }
        const doc = item.accepted[0];
        if (!doc) return { label: item.requirement.label, value: item.requirement.required ? MISSING : t('Not given (optional)', 'ನೀಡಿಲ್ಲ (ಐಚ್ಛಿಕ)', 'नहीं दिया (वैकल्पिक)'), note: item.requirement.required ? 'missing' : undefined };
        const kind = doc.kind;
        return {
          label: item.requirement.label,
          value: each((lang) => {
            const name = KIND_NAMES[kind][lang];
            const aadhaar = doc.aadhaarLast4;
            return aadhaar ? `${name}: ${maskedAadhaar(aadhaar)}` : name;
          }),
          note: doc.aadhaarLast4 ? 'masked' : 'checked',
        };
      }),
    },
  ];

  // Phase 6: a group's file shows the group, its members and records right after who is applying.
  if (group) sections.splice(1, 0, group.section);

  // What a lender's system reads later (phase 4): ids and values, no display text.
  const data = {
    applicationId: input.applicationId,
    choice: { path: choice.path, schemeId: choice.schemeId ?? null, schemeVersionId: scheme?.versionId ?? null },
    applicantName: input.applicant.name,
    facts: Object.fromEntries(Object.entries(facts).filter(([k]) => FACT_LABELS[k as FactKey] || k === 'loan_amount' || k === 'loan_purpose').sort(([a], [b]) => a.localeCompare(b))),
    udyam: input.udyam,
    loans: input.loans.map((l) => ({ id: l.id, lenderType: l.lenderType, amount: l.amount, rateBasisPoints: l.rateBasisPoints, ratePeriod: l.ratePeriod })),
    documents: input.checklist.flatMap((i) => i.accepted.map((d) => ({ requirement: i.requirement.id, id: d.id, kind: d.kind }))),
    income: input.income,
    ...(input.story ? { incomeStory: input.story } : {}),
    ...(group ? { group: group.data } : {}),
  };
  // A required bank statement or passbook comes with the income proof: until that is added, it is missing too, so the file can't be approved.
  const missing = input.checklist
    .filter((i) => i.requirement.required && i.status !== 'done' && (i.status !== 'income_step' || !input.income))
    .map((i) => i.requirement.id);
  return { sections, data, digest: digestOf({ sections, data }), missing };
}

export type ApplicationFile = ReturnType<typeof buildFile>;


/** A fingerprint of exactly what the applicant sees and approves. Keys are sorted, so it does not depend on order. */
export function digestOf(value: unknown): string {
  return createHash('sha256').update(stableJson(value)).digest('hex');
}

function stableJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(',')}}`;
}

/** The file as sentences, for reading aloud in the applicant's language. */
export function readAloud(sections: FileSection[], lang: Language): string[] {
  return sections.map((s) => `${s.title[lang]}. ${s.fields.map((f) => `${f.label[lang]}: ${f.value[lang]}.`).join(' ')}`);
}
