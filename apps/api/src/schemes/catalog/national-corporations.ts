import type { SchemeData } from '../scheme.schema.js';
import { t } from './text.js';

/**
 * The national finance corporations. None lends to people directly: in Karnataka each lends through a state
 * corporation (its "State Channelising Agency"), which runs its own application rounds and may add rules.
 */
const NSFDC_ELIGIBILITY = 'https://nsfdc.nic.in/eligibility-requirements';
const NSFDC_SCHEMES = 'https://nsfdc.nic.in/scheme';
const NSFDC_SCAS = 'https://nsfdc.nic.in/storage/channel-partners/attachments/20260401_164458_Ip6UJm.pdf';
const NSKFDC_LPG = 'https://nskfdc.nic.in/en/system/files/LPG%202024-25_0.pdf';
const NSKFDC_SCAS_ARCHIVE = 'https://web.archive.org/web/20260518092922/https://www.nskfdc.nic.in/en/content/home/list-channelizing-agencies';
const KSSKDC_MCF = 'https://ksskdc.karnataka.gov.in/29/micro-credit-scheme-%28m-c-f%29/en';
const NBCFDC_LOAN = 'https://nbcfdc.gov.in/nbcfdc/web/en/individual-loan-scheme';
const NBCFDC_RATES = 'https://nbcfdc.gov.in/nbcfdc/web/en/loans-pattern-of-finance';
const NBCFDC_SCA = 'https://nbcfdc.gov.in/nbcfdc/web/en/sca';
const NMDFC_SCHEMES = 'https://nmdfc.org/schemes/nmdfc-schemes';
const NMDFC_TERM = 'https://nmdfc.org/schemes/term-loan-scheme';
const NSTFDC_ELIGIBILITY = 'https://nstfdc.tribal.gov.in/frm_eligibility.aspx';
const NSTFDC_TERM = 'https://nstfdc.tribal.gov.in/frm_term_loan.aspx';
const NSTFDC_CHARTER = 'https://nstfdc.tribal.gov.in/UploadData/pdf/Citizen_Charter_2026.pdf';
const NSTFDC_NEWS = 'https://theprint.in/india/scheduled-tribes-finance-body-got-just-2-of-rs-750-crore-it-sought-from-centre-defunct-in-6-states/2883806/';
const PM_SURAJ = 'https://pmsuraj.dosje.gov.in/';

const karnataka = (url: string, quote: string) => ({
  id: 'karnataka',
  label: t('You live in Karnataka', 'ನೀವು ಕರ್ನಾಟಕದಲ್ಲಿ ವಾಸಿಸುತ್ತೀರಿ', 'आप कर्नाटक में रहते हैं'),
  failReason: t(
    'Saathi covers the Karnataka channel only; apply through your own state.',
    'ಸಾಥಿ ಕರ್ನಾಟಕದ ಮಾರ್ಗವನ್ನು ಮಾತ್ರ ತೋರಿಸುತ್ತದೆ; ನಿಮ್ಮ ರಾಜ್ಯದ ಮೂಲಕ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.',
    'साथी सिर्फ़ कर्नाटक का रास्ता दिखाता है; अपने राज्य के ज़रिए आवेदन करें।',
  ),
  source: { url, quote },
  all: [{ fact: 'district' as const, op: 'neq' as const, value: 'outside_karnataka' }],
});

const income = (limit: number, url: string, quote: string) => {
  const lakh = limit / 100_000;
  return {
    id: `income_${lakh}_lakh`,
    label: t(
      `Family income ₹${lakh} lakh a year or less`,
      `ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ₹${lakh} ಲಕ್ಷ ಅಥವಾ ಕಡಿಮೆ`,
      `परिवार की सालाना आमदनी ₹${lakh} लाख या कम`,
    ),
    failReason: t(
      `The family income limit is ₹${lakh} lakh a year.`,
      `ಕುಟುಂಬದ ಆದಾಯ ಮಿತಿ ವರ್ಷಕ್ಕೆ ₹${lakh} ಲಕ್ಷ.`,
      `परिवार की आमदनी की सीमा ₹${lakh} लाख सालाना है।`,
    ),
    source: { url, quote },
    all: [{ fact: 'family_income' as const, op: 'lte' as const, value: limit }],
  };
};

const loanCap = (limit: number, url: string, quote: string) => {
  const lakh = limit / 100_000;
  return {
    id: `up_to_${lakh}_lakh`,
    label: t(`You need ₹${lakh} lakh or less`, `ನಿಮಗೆ ₹${lakh} ಲಕ್ಷ ಅಥವಾ ಕಡಿಮೆ ಬೇಕು`, `आपको ₹${lakh} लाख या कम चाहिए`),
    failReason: t(`Loans go up to ₹${lakh} lakh.`, `ಸಾಲ ₹${lakh} ಲಕ್ಷದವರೆಗೆ ಮಾತ್ರ.`, `कर्ज़ ₹${lakh} लाख तक ही है।`),
    source: { url, quote },
    all: [{ fact: 'loan_amount' as const, op: 'lte' as const, value: limit }],
  };
};

const baseDocuments = [
  t('Aadhaar and bank passbook', 'ಆಧಾರ್ ಮತ್ತು ಬ್ಯಾಂಕ್ ಪಾಸ್‌ಬುಕ್', 'आधार और बैंक पासबुक'),
  t('Income certificate', 'ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ', 'आय प्रमाणपत्र'),
  t('A short project report and quotations', 'ಸಣ್ಣ ಯೋಜನಾ ವರದಿ ಮತ್ತು ದರಪಟ್ಟಿಗಳು', 'छोटी प्रोजेक्ट रिपोर्ट और कोटेशन'),
];

const throughKarnataka = (corpEn: string, corpKn: string, corpHi: string) =>
  t(
    `In Karnataka this loan comes through the ${corpEn}, which takes applications in its yearly call and may add its own rules. Ask its district office whether this year's round includes this loan.`,
    `ಕರ್ನಾಟಕದಲ್ಲಿ ಈ ಸಾಲ ${corpKn} ಮೂಲಕ ಬರುತ್ತದೆ; ಅದು ವಾರ್ಷಿಕ ಆಹ್ವಾನದಲ್ಲಿ ಅರ್ಜಿ ಸ್ವೀಕರಿಸುತ್ತದೆ ಮತ್ತು ತನ್ನದೇ ನಿಯಮಗಳನ್ನು ಸೇರಿಸಬಹುದು. ಈ ವರ್ಷದ ಸುತ್ತಿನಲ್ಲಿ ಈ ಸಾಲ ಇದೆಯೇ ಎಂದು ಅದರ ಜಿಲ್ಲಾ ಕಚೇರಿಯಲ್ಲಿ ಕೇಳಿ.`,
    `कर्नाटक में यह कर्ज़ ${corpHi} के ज़रिए मिलता है, जो सालाना दौर में आवेदन लेता है और अपने नियम जोड़ सकता है। इस साल के दौर में यह कर्ज़ है या नहीं, उसके ज़िला दफ़्तर से पूछें।`,
  );

export const nsfdc: SchemeData = {
  id: 'nsfdc',
  name: t('NSFDC loan (Scheduled Castes)', 'ಎನ್‌ಎಸ್‌ಎಫ್‌ಡಿಸಿ ಸಾಲ (ಪರಿಶಿಷ್ಟ ಜಾತಿ)', 'एनएसएफ़डीसी कर्ज़ (अनुसूचित जाति)'),
  runBy: t(
    'National Scheduled Castes Finance and Development Corporation, through the Dr. B.R. Ambedkar Development Corporation in Karnataka',
    'ರಾಷ್ಟ್ರೀಯ ಪರಿಶಿಷ್ಟ ಜಾತಿಗಳ ಹಣಕಾಸು ಮತ್ತು ಅಭಿವೃದ್ಧಿ ನಿಗಮ, ಕರ್ನಾಟಕದಲ್ಲಿ ಡಾ. ಬಿ.ಆರ್. ಅಂಬೇಡ್ಕರ್ ಅಭಿವೃದ್ಧಿ ನಿಗಮದ ಮೂಲಕ',
    'राष्ट्रीय अनुसूचित जाति वित्त और विकास निगम, कर्नाटक में डॉ. बी.आर. अंबेडकर विकास निगम के ज़रिए',
  ),
  level: 'central',
  benefitType: 'interest',
  benefit: t(
    'A low-interest loan for up to 90% of the project: up to ₹1.25 lakh at 6.5% (repaid in 3 years), or up to ₹45 lakh at 8% (repaid in 7 years).',
    'ಯೋಜನೆಯ ಶೇ.90ರವರೆಗೆ ಕಡಿಮೆ ಬಡ್ಡಿ ಸಾಲ: ₹1.25 ಲಕ್ಷದವರೆಗೆ ಶೇ.6.5 (3 ವರ್ಷದಲ್ಲಿ ಮರುಪಾವತಿ), ಅಥವಾ ₹45 ಲಕ್ಷದವರೆಗೆ ಶೇ.8 (7 ವರ್ಷದಲ್ಲಿ).',
    'प्रोजेक्ट के 90% तक कम ब्याज का कर्ज़: ₹1.25 लाख तक 6.5% पर (3 साल में वापसी), या ₹45 लाख तक 8% पर (7 साल में)।',
  ),
  maxLoan: 4_500_000,
  conditions: [
    {
      id: 'sc',
      label: t('You belong to a Scheduled Caste', 'ನೀವು ಪರಿಶಿಷ್ಟ ಜಾತಿಗೆ ಸೇರಿದವರು', 'आप अनुसूचित जाति से हैं'),
      failReason: t('Only for Scheduled Castes.', 'ಪರಿಶಿಷ್ಟ ಜಾತಿಯವರಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ अनुसूचित जाति के लिए।'),
      source: { url: NSFDC_ELIGIBILITY, quote: 'Caste Requirement: The beneficiary(ies) must belong to the Scheduled Caste (SC) community.' },
      all: [{ fact: 'social_category', op: 'eq', value: 'sc' }],
    },
    income(
      500_000,
      NSFDC_ELIGIBILITY,
      'Credit/Loan-Based Schemes: The annual family income of applicants must not exceed ₹ 5.00 lakh (applicable to both rural and urban areas, effective from January 7, 2026).',
    ),
    loanCap(4_500_000, NSFDC_SCHEMES, 'NSFDC provides term loans up to 90% of the project cost, above ₹ 1.25 lakh and up to ₹ 45 lakh per unit.'),
  ],
  documents: [...baseDocuments, t('Caste certificate', 'ಜಾತಿ ಪ್ರಮಾಣಪತ್ರ', 'जाति प्रमाणपत्र')],
  howToApply: t(
    'Apply on the PM-SURAJ portal (pmsuraj.dosje.gov.in), or at the district office of the Dr. B.R. Ambedkar Development Corporation. NSFDC does not take applications directly.',
    'ಪಿಎಂ-ಸೂರಜ್ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ (pmsuraj.dosje.gov.in), ಅಥವಾ ಡಾ. ಬಿ.ಆರ್. ಅಂಬೇಡ್ಕರ್ ಅಭಿವೃದ್ಧಿ ನಿಗಮದ ಜಿಲ್ಲಾ ಕಚೇರಿಯಲ್ಲಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ. ಎನ್‌ಎಸ್‌ಎಫ್‌ಡಿಸಿ ನೇರವಾಗಿ ಅರ್ಜಿ ಸ್ವೀಕರಿಸುವುದಿಲ್ಲ.',
    'पीएम-सूरज पोर्टल (pmsuraj.dosje.gov.in) पर, या डॉ. बी.आर. अंबेडकर विकास निगम के ज़िला दफ़्तर में आवेदन करें। एनएसएफ़डीसी सीधे आवेदन नहीं लेता।',
  ),
  applyUrl: PM_SURAJ,
  window: {
    kind: 'unconfirmed',
    note: throughKarnataka('Dr. B.R. Ambedkar Development Corporation', 'ಡಾ. ಬಿ.ಆರ್. ಅಂಬೇಡ್ಕರ್ ಅಭಿವೃದ್ಧಿ ನಿಗಮದ', 'डॉ. बी.आर. अंबेडकर विकास निगम'),
  },
  sources: [
    { title: 'NSFDC: eligibility requirements', url: NSFDC_ELIGIBILITY, date: '2026-12-07' },
    { title: 'NSFDC: schemes (page updated 29.11.2026)', url: NSFDC_SCHEMES, date: '2026-11-29' },
    { title: 'NSFDC: State Channelising Agencies list', url: NSFDC_SCAS, date: '2026-04-01' },
  ],
  lastChecked: '2026-12-07',
  tests: [
    { name: 'SC vendor, ₹1.8 lakh income, ₹1 lakh: eligible', facts: { social_category: 'sc', family_income: 180_000, loan_amount: 100_000 }, expect: 'eligible' },
    {
      name: 'SC with ₹6 lakh income: not eligible',
      facts: { social_category: 'sc', family_income: 600_000, loan_amount: 100_000 },
      expect: 'not_eligible',
      because: ['income_5_lakh'],
    },
    { name: 'OBC: not eligible', facts: { social_category: 'obc', family_income: 100_000, loan_amount: 100_000 }, expect: 'not_eligible', because: ['sc'] },
  ],
};

export const nskfdc: SchemeData = {
  id: 'nskfdc',
  name: t('NSKFDC loan (sanitation workers and families)', 'ಎನ್‌ಎಸ್‌ಕೆಎಫ್‌ಡಿಸಿ ಸಾಲ (ನೈರ್ಮಲ್ಯ ಕಾರ್ಮಿಕರು ಮತ್ತು ಕುಟುಂಬಗಳು)', 'एनएसकेएफ़डीसी कर्ज़ (सफ़ाई कर्मचारी और परिवार)'),
  runBy: t(
    'National Safai Karamcharis Finance and Development Corporation, through the Karnataka State Safai Karmachari Development Corporation',
    'ರಾಷ್ಟ್ರೀಯ ಸಫಾಯಿ ಕರ್ಮಚಾರಿಗಳ ಹಣಕಾಸು ಮತ್ತು ಅಭಿವೃದ್ಧಿ ನಿಗಮ, ಕರ್ನಾಟಕ ರಾಜ್ಯ ಸಫಾಯಿ ಕರ್ಮಚಾರಿಗಳ ಅಭಿವೃದ್ಧಿ ನಿಗಮದ ಮೂಲಕ',
    'राष्ट्रीय सफ़ाई कर्मचारी वित्त और विकास निगम, कर्नाटक राज्य सफ़ाई कर्मचारी विकास निगम के ज़रिए',
  ),
  level: 'central',
  benefitType: 'interest',
  benefit: t(
    'A low-interest loan for up to 90% of the project: up to ₹15 lakh at 8–9%; for women, ₹1–2 lakh at 6–7%. No income limit. In Karnataka the state corporation also runs its own group scheme (subsidy plus a small loan at 4%).',
    'ಯೋಜನೆಯ ಶೇ.90ರವರೆಗೆ ಕಡಿಮೆ ಬಡ್ಡಿ ಸಾಲ: ₹15 ಲಕ್ಷದವರೆಗೆ ಶೇ.8–9; ಮಹಿಳೆಯರಿಗೆ ₹1–2 ಲಕ್ಷ ಶೇ.6–7. ಆದಾಯ ಮಿತಿ ಇಲ್ಲ. ಕರ್ನಾಟಕದಲ್ಲಿ ರಾಜ್ಯ ನಿಗಮ ತನ್ನದೇ ಗುಂಪು ಯೋಜನೆಯನ್ನೂ ನಡೆಸುತ್ತದೆ (ಸಹಾಯಧನ ಮತ್ತು ಶೇ.4ರ ಸಣ್ಣ ಸಾಲ).',
    'प्रोजेक्ट के 90% तक कम ब्याज का कर्ज़: ₹15 लाख तक 8–9% पर; महिलाओं को ₹1–2 लाख 6–7% पर। कोई आमदनी सीमा नहीं। कर्नाटक में राज्य निगम अपनी समूह योजना भी चलाता है (सब्सिडी और 4% का छोटा कर्ज़)।',
  ),
  maxLoan: 1_500_000,
  conditions: [
    {
      id: 'safai_karamchari',
      label: t(
        'You or your family do sanitation work or waste picking, or were manual scavengers',
        'ನೀವು ಅಥವಾ ನಿಮ್ಮ ಕುಟುಂಬ ನೈರ್ಮಲ್ಯ ಕೆಲಸ ಅಥವಾ ಕಸ ಆಯುವ ಕೆಲಸ ಮಾಡುತ್ತೀರಿ, ಅಥವಾ ಮ್ಯಾನುಯಲ್ ಸ್ಕ್ಯಾವೆಂಜರ್ ಆಗಿದ್ದಿರಿ',
        'आप या आपका परिवार सफ़ाई या कचरा बीनने का काम करता है, या हाथ से मैला ढोने वाले थे',
      ),
      failReason: t(
        'Only for sanitation workers, waste pickers, identified manual scavengers and their dependants.',
        'ನೈರ್ಮಲ್ಯ ಕಾರ್ಮಿಕರು, ಕಸ ಆಯುವವರು, ಗುರುತಿಸಲಾದ ಮ್ಯಾನುಯಲ್ ಸ್ಕ್ಯಾವೆಂಜರ್‌ಗಳು ಮತ್ತು ಅವರ ಅವಲಂಬಿತರಿಗೆ ಮಾತ್ರ.',
        'सिर्फ़ सफ़ाई कर्मचारियों, कचरा बीनने वालों, पहचाने गए हाथ से मैला ढोने वालों और उन पर निर्भर लोगों के लिए।',
      ),
      source: { url: NSKFDC_LPG, page: '4', quote: 'Safai Karamcharis (including Wastepickers), identified Manual Scavengers and their dependents.' },
      all: [{ fact: 'safai_karamchari', op: 'eq', value: true }],
    },
    {
      id: 'age_18',
      label: t('You are 18 or older', 'ನಿಮಗೆ 18 ಅಥವಾ ಹೆಚ್ಚು ವರ್ಷ', 'आपकी उम्र 18 या ज़्यादा है'),
      failReason: t('Family members must be 18 or older to get a loan.', 'ಸಾಲ ಪಡೆಯಲು ಕುಟುಂಬದ ಸದಸ್ಯರಿಗೆ 18 ವರ್ಷ ಆಗಿರಬೇಕು.', 'कर्ज़ के लिए परिवार के सदस्य की उम्र 18 या ज़्यादा होनी चाहिए।'),
      source: {
        url: NSKFDC_LPG,
        page: '5',
        quote:
          '“Dependant” in relation to a Safai Karamcharis (including Wastepickers), Manual Scavengers includes a member of his family, who is dependent on him/her and has attained the age of 18 years & above for the purpose of financial assistance',
      },
      all: [{ fact: 'age', op: 'gte', value: 18 }],
    },
  ],
  documents: [
    ...baseDocuments,
    t(
      'Certificate of the sanitation work from a revenue or municipal officer, gazetted officer, councillor or gram panchayat head (not needed if you are on the manual scavenger survey list)',
      'ಕಂದಾಯ ಅಥವಾ ನಗರಸಭೆ ಅಧಿಕಾರಿ, ಗೆಜೆಟೆಡ್ ಅಧಿಕಾರಿ, ಸದಸ್ಯರು ಅಥವಾ ಗ್ರಾಮ ಪಂಚಾಯಿತಿ ಅಧ್ಯಕ್ಷರಿಂದ ನೈರ್ಮಲ್ಯ ಕೆಲಸದ ಪ್ರಮಾಣಪತ್ರ (ಮ್ಯಾನುಯಲ್ ಸ್ಕ್ಯಾವೆಂಜರ್ ಸಮೀಕ್ಷೆ ಪಟ್ಟಿಯಲ್ಲಿದ್ದರೆ ಬೇಕಿಲ್ಲ)',
      'राजस्व या नगर अधिकारी, राजपत्रित अधिकारी, पार्षद या ग्राम पंचायत प्रधान से सफ़ाई के काम का प्रमाणपत्र (मैला ढोने वालों की सर्वे सूची में हैं तो ज़रूरी नहीं)',
    ),
  ],
  howToApply: t(
    'Apply on the PM-SURAJ portal (pmsuraj.dosje.gov.in), or at the district office of the Karnataka State Safai Karmachari Development Corporation.',
    'ಪಿಎಂ-ಸೂರಜ್ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ (pmsuraj.dosje.gov.in), ಅಥವಾ ಕರ್ನಾಟಕ ರಾಜ್ಯ ಸಫಾಯಿ ಕರ್ಮಚಾರಿಗಳ ಅಭಿವೃದ್ಧಿ ನಿಗಮದ ಜಿಲ್ಲಾ ಕಚೇರಿಯಲ್ಲಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.',
    'पीएम-सूरज पोर्टल (pmsuraj.dosje.gov.in) पर, या कर्नाटक राज्य सफ़ाई कर्मचारी विकास निगम के ज़िला दफ़्तर में आवेदन करें।',
  ),
  applyUrl: PM_SURAJ,
  window: {
    kind: 'unconfirmed',
    note: throughKarnataka(
      'Karnataka State Safai Karmachari Development Corporation',
      'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಸಫಾಯಿ ಕರ್ಮಚಾರಿಗಳ ಅಭಿವೃದ್ಧಿ ನಿಗಮದ',
      'कर्नाटक राज्य सफ़ाई कर्मचारी विकास निगम',
    ),
  },
  sources: [
    { title: 'NSKFDC Lending Policy and Guidelines 2024-25 (nskfdc.nic.in did not load on 7 Dec 2026; checked against archived copies of April–June 2026)', url: NSKFDC_LPG },
    { title: 'NSKFDC: list of channelising agencies (archived copy, 18 May 2026)', url: NSKFDC_SCAS_ARCHIVE, date: '2026-05-18' },
    { title: 'KSSKDC: micro-credit scheme (Karnataka version)', url: KSSKDC_MCF },
  ],
  lastChecked: '2026-12-07',
  tests: [
    { name: 'Waste picker aged 30: eligible', facts: { safai_karamchari: true, age: 30 }, expect: 'eligible' },
    { name: 'Not asked yet: maybe', facts: { age: 30 }, expect: 'maybe', because: ['safai_karamchari'] },
    { name: 'Other work: not eligible', facts: { safai_karamchari: false, age: 30 }, expect: 'not_eligible', because: ['safai_karamchari'] },
  ],
};

export const nbcfdc: SchemeData = {
  id: 'nbcfdc',
  name: t('NBCFDC loan (backward classes)', 'ಎನ್‌ಬಿಸಿಎಫ್‌ಡಿಸಿ ಸಾಲ (ಹಿಂದುಳಿದ ವರ್ಗಗಳು)', 'एनबीसीएफ़डीसी कर्ज़ (पिछड़े वर्ग)'),
  runBy: t(
    'National Backward Classes Finance and Development Corporation, through the D. Devaraj Urs Backward Classes Development Corporation',
    'ರಾಷ್ಟ್ರೀಯ ಹಿಂದುಳಿದ ವರ್ಗಗಳ ಹಣಕಾಸು ಮತ್ತು ಅಭಿವೃದ್ಧಿ ನಿಗಮ, ಡಿ. ದೇವರಾಜ ಅರಸು ಹಿಂದುಳಿದ ವರ್ಗಗಳ ಅಭಿವೃದ್ಧಿ ನಿಗಮದ ಮೂಲಕ',
    'राष्ट्रीय पिछड़ा वर्ग वित्त और विकास निगम, डी. देवराज अरसु पिछड़ा वर्ग विकास निगम के ज़रिए',
  ),
  level: 'central',
  benefitType: 'interest',
  benefit: t(
    'A low-interest loan for up to 85% of the project: up to ₹1.25 lakh at 7% (4 years), or up to ₹25 lakh at 8% (7 years).',
    'ಯೋಜನೆಯ ಶೇ.85ರವರೆಗೆ ಕಡಿಮೆ ಬಡ್ಡಿ ಸಾಲ: ₹1.25 ಲಕ್ಷದವರೆಗೆ ಶೇ.7 (4 ವರ್ಷ), ಅಥವಾ ₹25 ಲಕ್ಷದವರೆಗೆ ಶೇ.8 (7 ವರ್ಷ).',
    'प्रोजेक्ट के 85% तक कम ब्याज का कर्ज़: ₹1.25 लाख तक 7% पर (4 साल), या ₹25 लाख तक 8% पर (7 साल)।',
  ),
  maxLoan: 2_500_000,
  conditions: [
    {
      id: 'obc',
      label: t('You belong to a backward class', 'ನೀವು ಹಿಂದುಳಿದ ವರ್ಗಕ್ಕೆ ಸೇರಿದವರು', 'आप पिछड़े वर्ग से हैं'),
      failReason: t(
        'Only for backward classes on the central or state list.',
        'ಕೇಂದ್ರ ಅಥವಾ ರಾಜ್ಯ ಪಟ್ಟಿಯಲ್ಲಿರುವ ಹಿಂದುಳಿದ ವರ್ಗಗಳಿಗೆ ಮಾತ್ರ.',
        'सिर्फ़ केंद्र या राज्य सूची के पिछड़े वर्गों के लिए।',
      ),
      source: { url: NBCFDC_LOAN, quote: 'Members of Backward Classes, as notified by Central Government/State Governments from time to time.' },
      all: [{ fact: 'social_category', op: 'eq', value: 'obc' }],
    },
    income(500_000, NBCFDC_LOAN, "Applicant's annual family income should be upto Rs. 5.00 Lakh."),
    loanCap(2_500_000, NBCFDC_LOAN, 'Maximum loan limit : Rs. 25.00 Lakh (per beneficiary)'),
  ],
  documents: [...baseDocuments, t('Caste certificate', 'ಜಾತಿ ಪ್ರಮಾಣಪತ್ರ', 'जाति प्रमाणपत्र')],
  howToApply: t(
    'Apply on the PM-SURAJ portal (pmsuraj.dosje.gov.in), or at the district office of the D. Devaraj Urs Backward Classes Development Corporation, or a bank branch.',
    'ಪಿಎಂ-ಸೂರಜ್ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ (pmsuraj.dosje.gov.in), ಅಥವಾ ಡಿ. ದೇವರಾಜ ಅರಸು ಹಿಂದುಳಿದ ವರ್ಗಗಳ ಅಭಿವೃದ್ಧಿ ನಿಗಮದ ಜಿಲ್ಲಾ ಕಚೇರಿ ಅಥವಾ ಬ್ಯಾಂಕ್ ಶಾಖೆಯಲ್ಲಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.',
    'पीएम-सूरज पोर्टल (pmsuraj.dosje.gov.in) पर, या डी. देवराज अरसु पिछड़ा वर्ग विकास निगम के ज़िला दफ़्तर या बैंक शाखा में आवेदन करें।',
  ),
  applyUrl: PM_SURAJ,
  window: {
    kind: 'unconfirmed',
    note: throughKarnataka(
      'D. Devaraj Urs Backward Classes Development Corporation',
      'ಡಿ. ದೇವರಾಜ ಅರಸು ಹಿಂದುಳಿದ ವರ್ಗಗಳ ಅಭಿವೃದ್ಧಿ ನಿಗಮದ',
      'डी. देवराज अरसु पिछड़ा वर्ग विकास निगम',
    ),
  },
  sources: [
    { title: 'NBCFDC: individual loan scheme', url: NBCFDC_LOAN },
    { title: 'NBCFDC: pattern of finance from 01.04.2025', url: NBCFDC_RATES, date: '2025-04-01' },
    { title: 'NBCFDC: State Channelising Agencies', url: NBCFDC_SCA },
  ],
  lastChecked: '2026-12-07',
  tests: [
    { name: 'OBC with ₹3 lakh income asking ₹2 lakh: eligible', facts: { social_category: 'obc', family_income: 300_000, loan_amount: 200_000 }, expect: 'eligible' },
    {
      name: '₹30 lakh: not eligible',
      facts: { social_category: 'obc', family_income: 300_000, loan_amount: 3_000_000 },
      expect: 'not_eligible',
      because: ['up_to_25_lakh'],
    },
  ],
};

export const nmdfc: SchemeData = {
  id: 'nmdfc',
  name: t('NMDFC loan (minorities)', 'ಎನ್‌ಎಂಡಿಎಫ್‌ಸಿ ಸಾಲ (ಅಲ್ಪಸಂಖ್ಯಾತರು)', 'एनएमडीएफ़सी कर्ज़ (अल्पसंख्यक)'),
  runBy: t(
    'National Minorities Development and Finance Corporation, through the Karnataka Minorities Development Corporation',
    'ರಾಷ್ಟ್ರೀಯ ಅಲ್ಪಸಂಖ್ಯಾತರ ಅಭಿವೃದ್ಧಿ ಮತ್ತು ಹಣಕಾಸು ನಿಗಮ, ಕರ್ನಾಟಕ ಅಲ್ಪಸಂಖ್ಯಾತರ ಅಭಿವೃದ್ಧಿ ನಿಗಮದ ಮೂಲಕ',
    'राष्ट्रीय अल्पसंख्यक विकास और वित्त निगम, कर्नाटक अल्पसंख्यक विकास निगम के ज़रिए',
  ),
  level: 'central',
  benefitType: 'interest',
  benefit: t(
    'Family income up to ₹3 lakh: a loan up to ₹20 lakh at 6% (small loans up to ₹1 lakh at 7%). Up to ₹8 lakh: up to ₹27 lakh at 8% (6% for women). Repaid in 5 years.',
    'ಕುಟುಂಬದ ಆದಾಯ ₹3 ಲಕ್ಷದವರೆಗೆ: ₹20 ಲಕ್ಷದವರೆಗೆ ಶೇ.6ರ ಸಾಲ (₹1 ಲಕ್ಷದವರೆಗಿನ ಸಣ್ಣ ಸಾಲ ಶೇ.7). ₹8 ಲಕ್ಷದವರೆಗೆ: ₹27 ಲಕ್ಷದವರೆಗೆ ಶೇ.8 (ಮಹಿಳೆಯರಿಗೆ ಶೇ.6). 5 ವರ್ಷದಲ್ಲಿ ಮರುಪಾವತಿ.',
    'परिवार की आमदनी ₹3 लाख तक: ₹20 लाख तक 6% पर कर्ज़ (₹1 लाख तक के छोटे कर्ज़ 7% पर)। ₹8 लाख तक: ₹27 लाख तक 8% पर (महिलाओं को 6%)। 5 साल में वापसी।',
  ),
  maxLoan: 2_700_000,
  conditions: [
    {
      id: 'minority',
      label: t('You belong to a religious minority', 'ನೀವು ಧಾರ್ಮಿಕ ಅಲ್ಪಸಂಖ್ಯಾತರು', 'आप धार्मिक अल्पसंख्यक हैं'),
      failReason: t('Only for notified minority communities.', 'ಅಧಿಸೂಚಿತ ಅಲ್ಪಸಂಖ್ಯಾತ ಸಮುದಾಯಗಳಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ अधिसूचित अल्पसंख्यक समुदायों के लिए।'),
      source: { url: NMDFC_TERM, quote: 'Must belong to one of the notified minority communities recognised by the Government of India.' },
      all: [{ fact: 'is_minority', op: 'eq', value: true }],
    },
    {
      id: 'age_18',
      label: t('You are 18 or older', 'ನಿಮಗೆ 18 ಅಥವಾ ಹೆಚ್ಚು ವರ್ಷ', 'आपकी उम्र 18 या ज़्यादा है'),
      failReason: t('Only for applicants 18 or older.', '18 ವರ್ಷ ಅಥವಾ ಮೇಲ್ಪಟ್ಟವರಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ 18 या ज़्यादा उम्र वालों के लिए।'),
      source: { url: NMDFC_TERM, quote: 'Must be at least 18 years of age at the time of application.' },
      all: [{ fact: 'age', op: 'gte', value: 18 }],
    },
    income(800_000, NMDFC_SCHEMES, 'Credit Line-2: The benefits are available to persons with annual family income of upto Rs. 8.00 lakh.'),
    {
      id: 'no_default',
      label: t('You have not defaulted on a loan', 'ನೀವು ಸಾಲ ಬಾಕಿ ಉಳಿಸಿಲ್ಲ (ಡೀಫಾಲ್ಟ್ ಆಗಿಲ್ಲ)', 'आपने कोई कर्ज़ डिफ़ॉल्ट नहीं किया'),
      failReason: t('Not for people who defaulted on a bank loan.', 'ಬ್ಯಾಂಕ್ ಸಾಲ ಬಾಕಿ ಉಳಿಸಿದವರಿಗೆ ಅಲ್ಲ.', 'बैंक कर्ज़ डिफ़ॉल्ट करने वालों के लिए नहीं।'),
      source: { url: NMDFC_TERM, quote: 'Should not be a defaulter with any bank or financial institution.' },
      all: [{ fact: 'loan_default', op: 'eq', value: false }],
    },
    loanCap(2_700_000, NMDFC_TERM, 'NMDFC provides loan to the extent of 90% of the project cost, subject to a maximum of Rs. 27.00 lakh.'),
  ],
  documents: [...baseDocuments, t('Minority certificate', 'ಅಲ್ಪಸಂಖ್ಯಾತ ಪ್ರಮಾಣಪತ್ರ', 'अल्पसंख्यक प्रमाणपत्र'), t('2 photos', '2 ಭಾವಚಿತ್ರ', '2 फ़ोटो')],
  howToApply: t(
    'Apply at the Karnataka Minorities Development Corporation (its online portal or district office). KMDC asks for a property mortgage for larger loans and may add its own rules. Christians are now served by a separate Christian development corporation.',
    'ಕರ್ನಾಟಕ ಅಲ್ಪಸಂಖ್ಯಾತರ ಅಭಿವೃದ್ಧಿ ನಿಗಮದಲ್ಲಿ (ಆನ್‌ಲೈನ್ ಪೋರ್ಟಲ್ ಅಥವಾ ಜಿಲ್ಲಾ ಕಚೇರಿ) ಅರ್ಜಿ ಸಲ್ಲಿಸಿ. ದೊಡ್ಡ ಸಾಲಕ್ಕೆ ನಿಗಮ ಆಸ್ತಿ ಅಡಮಾನ ಕೇಳುತ್ತದೆ ಮತ್ತು ತನ್ನದೇ ನಿಯಮ ಸೇರಿಸಬಹುದು. ಕ್ರೈಸ್ತರಿಗೆ ಈಗ ಪ್ರತ್ಯೇಕ ಕ್ರೈಸ್ತ ಅಭಿವೃದ್ಧಿ ನಿಗಮವಿದೆ.',
    'कर्नाटक अल्पसंख्यक विकास निगम में (ऑनलाइन पोर्टल या ज़िला दफ़्तर) आवेदन करें। बड़े कर्ज़ के लिए निगम संपत्ति गिरवी माँगता है और अपने नियम जोड़ सकता है। ईसाइयों के लिए अब अलग ईसाई विकास निगम है।',
  ),
  applyUrl: 'https://kmdconline.karnataka.gov.in/Portal/home',
  window: {
    kind: 'unconfirmed',
    note: throughKarnataka('Karnataka Minorities Development Corporation', 'ಕರ್ನಾಟಕ ಅಲ್ಪಸಂಖ್ಯಾತರ ಅಭಿವೃದ್ಧಿ ನಿಗಮದ', 'कर्नाटक अल्पसंख्यक विकास निगम'),
  },
  sources: [
    { title: 'NMDFC: schemes and credit lines', url: NMDFC_SCHEMES, date: '2026-12-07' },
    { title: 'NMDFC: term loan scheme', url: NMDFC_TERM, date: '2026-12-07' },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'Muslim trader, ₹4 lakh income, ₹5 lakh loan: eligible',
      facts: { is_minority: true, age: 40, family_income: 400_000, loan_default: false, loan_amount: 500_000 },
      expect: 'eligible',
    },
    {
      name: 'Income ₹10 lakh: not eligible',
      facts: { is_minority: true, age: 40, family_income: 1_000_000, loan_default: false, loan_amount: 500_000 },
      expect: 'not_eligible',
      because: ['income_8_lakh'],
    },
  ],
};

export const nstfdc: SchemeData = {
  id: 'nstfdc',
  name: t('NSTFDC loan (Scheduled Tribes)', 'ಎನ್‌ಎಸ್‌ಟಿಎಫ್‌ಡಿಸಿ ಸಾಲ (ಪರಿಶಿಷ್ಟ ಪಂಗಡ)', 'एनएसटीएफ़डीसी कर्ज़ (अनुसूचित जनजाति)'),
  runBy: t(
    'National Scheduled Tribes Finance and Development Corporation, through the Karnataka Maharshi Valmiki ST Development Corporation',
    'ರಾಷ್ಟ್ರೀಯ ಪರಿಶಿಷ್ಟ ಪಂಗಡಗಳ ಹಣಕಾಸು ಮತ್ತು ಅಭಿವೃದ್ಧಿ ನಿಗಮ, ಕರ್ನಾಟಕ ಮಹರ್ಷಿ ವಾಲ್ಮೀಕಿ ಪ.ಪಂ ಅಭಿವೃದ್ಧಿ ನಿಗಮದ ಮೂಲಕ',
    'राष्ट्रीय अनुसूचित जनजाति वित्त और विकास निगम, कर्नाटक महर्षि वाल्मीकि ST विकास निगम के ज़रिए',
  ),
  level: 'central',
  benefitType: 'interest',
  benefit: t(
    'A loan for up to 90% of the project: 6% up to ₹5 lakh, 8% up to ₹10 lakh, 10% above (repaid in 5 years). ST women: up to ₹2 lakh at 4%.',
    'ಯೋಜನೆಯ ಶೇ.90ರವರೆಗೆ ಸಾಲ: ₹5 ಲಕ್ಷದವರೆಗೆ ಶೇ.6, ₹10 ಲಕ್ಷದವರೆಗೆ ಶೇ.8, ಮೇಲ್ಪಟ್ಟು ಶೇ.10 (5 ವರ್ಷದಲ್ಲಿ ಮರುಪಾವತಿ). ಪ.ಪಂ ಮಹಿಳೆಯರಿಗೆ: ₹2 ಲಕ್ಷದವರೆಗೆ ಶೇ.4.',
    'प्रोजेक्ट के 90% तक कर्ज़: ₹5 लाख तक 6%, ₹10 लाख तक 8%, उससे ऊपर 10% (5 साल में वापसी)। ST महिलाओं को: ₹2 लाख तक 4% पर।',
  ),
  maxLoan: 4_500_000,
  conditions: [
    {
      id: 'st',
      label: t('You belong to a Scheduled Tribe', 'ನೀವು ಪರಿಶಿಷ್ಟ ಪಂಗಡಕ್ಕೆ ಸೇರಿದವರು', 'आप अनुसूचित जनजाति से हैं'),
      failReason: t('Only for Scheduled Tribes.', 'ಪರಿಶಿಷ್ಟ ಪಂಗಡದವರಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ अनुसूचित जनजाति के लिए।'),
      source: { url: NSTFDC_ELIGIBILITY, quote: 'All applicant(s)/member(s) should belong to the Scheduled Tribes community.' },
      all: [{ fact: 'social_category', op: 'eq', value: 'st' }],
    },
    karnataka(
      NSTFDC_ELIGIBILITY,
      'Financial assistance is to be extended only to the eligible person(s) who is/are residing in the concerned State/U.T. for which the said Tribe has been notified as Scheduled Tribe by the Government.',
    ),
    income(300_000, NSTFDC_ELIGIBILITY, 'Annual family income of the applicant(s) should not exceed Rs.3,00,000/- p.a. for both rural and urban areas.'),
  ],
  documents: [...baseDocuments, t('Caste certificate', 'ಜಾತಿ ಪ್ರಮಾಣಪತ್ರ', 'जाति प्रमाणपत्र')],
  howToApply: t(
    'Ask at the district office of the Karnataka Maharshi Valmiki ST Development Corporation. NSTFDC does not take applications directly and is not on PM-SURAJ.',
    'ಕರ್ನಾಟಕ ಮಹರ್ಷಿ ವಾಲ್ಮೀಕಿ ಪ.ಪಂ ಅಭಿವೃದ್ಧಿ ನಿಗಮದ ಜಿಲ್ಲಾ ಕಚೇರಿಯಲ್ಲಿ ಕೇಳಿ. ಎನ್‌ಎಸ್‌ಟಿಎಫ್‌ಡಿಸಿ ನೇರವಾಗಿ ಅರ್ಜಿ ಸ್ವೀಕರಿಸುವುದಿಲ್ಲ ಮತ್ತು ಪಿಎಂ-ಸೂರಜ್‌ನಲ್ಲಿ ಇಲ್ಲ.',
    'कर्नाटक महर्षि वाल्मीकि ST विकास निगम के ज़िला दफ़्तर में पूछें। एनएसटीएफ़डीसी सीधे आवेदन नहीं लेता और पीएम-सूरज पर नहीं है।',
  ),
  window: {
    kind: 'unconfirmed',
    note: t(
      "A March 2026 news report listed Karnataka's channel (the Valmiki corporation) as not giving NSTFDC loans at present. We could not confirm this. Ask the Valmiki corporation's district office.",
      'ಮಾರ್ಚ್ 2026ರ ಸುದ್ದಿ ವರದಿಯೊಂದು ಕರ್ನಾಟಕದ ಮಾರ್ಗ (ವಾಲ್ಮೀಕಿ ನಿಗಮ) ಸದ್ಯ ಎನ್‌ಎಸ್‌ಟಿಎಫ್‌ಡಿಸಿ ಸಾಲ ನೀಡುತ್ತಿಲ್ಲ ಎಂದು ಹೇಳಿತ್ತು. ಇದನ್ನು ಖಚಿತಪಡಿಸಲಾಗಲಿಲ್ಲ. ವಾಲ್ಮೀಕಿ ನಿಗಮದ ಜಿಲ್ಲಾ ಕಚೇರಿಯಲ್ಲಿ ಕೇಳಿ.',
      'मार्च 2026 की एक ख़बर में कर्नाटक का रास्ता (वाल्मीकि निगम) अभी एनएसटीएफ़डीसी कर्ज़ न देने वालों में बताया गया था। हम इसे पक्का नहीं कर पाए। वाल्मीकि निगम के ज़िला दफ़्तर से पूछें।',
    ),
  },
  sources: [
    { title: 'NSTFDC: eligibility', url: NSTFDC_ELIGIBILITY },
    { title: 'NSTFDC: term loan', url: NSTFDC_TERM },
    { title: "NSTFDC Citizen's Charter 2026", url: NSTFDC_CHARTER, date: '2026-04-01' },
    { title: 'ThePrint, 19 March 2026: state agencies not functional in 6 states (news report, not a government source)', url: NSTFDC_NEWS, date: '2026-03-19' },
  ],
  lastChecked: '2026-12-07',
  tests: [
    { name: 'ST in Raichur, ₹2 lakh income: eligible', facts: { social_category: 'st', district: 'raichur', family_income: 200_000 }, expect: 'eligible' },
    {
      name: '₹4 lakh income: not eligible',
      facts: { social_category: 'st', district: 'raichur', family_income: 400_000 },
      expect: 'not_eligible',
      because: ['income_3_lakh'],
    },
  ],
};
