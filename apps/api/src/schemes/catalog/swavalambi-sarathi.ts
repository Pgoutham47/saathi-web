import type { Condition, SchemeData } from '../scheme.schema.js';
import { t } from './text.js';

/**
 * Swavalambi Sarathi: a subsidy on a bank loan for a taxi or goods vehicle. Each Karnataka corporation runs its own
 * version with its own rules, so each is a scheme of its own here (SC, ST, backward classes, minorities).
 */
const ADCL = 'https://adcl.karnataka.gov.in/32/savalambi-sarathi/kn';
const ADCL_EXTENSION_NEWS = 'https://suddione.com/attention-people-of-the-state-the-application-submission-period-for-various-welfare-schemes-has-been-extended/';
const VALMIKI = 'https://kmvstdcl.karnataka.gov.in/16/self-employment-program/kn';
const VALMIKI_ELIGIBILITY = 'https://kmvstdcl.karnataka.gov.in/19/general-eligibility-requirements-for-availing-the-facility/kn';
const VALMIKI_CALL_NEWS = 'https://suddione.com/applications-invited-for-various-schemes-of-the-karnataka-valmiki-development-corporation-last-date-is-october-17/';
const DBCDC = 'https://dbcdc.karnataka.gov.in/34/tourist-taxi/kn';
const DBCDC_NOTICE = 'https://dbcdc.karnataka.gov.in/uploads/media_to_upload1788240988.jpg';
const KMDC = 'https://kmdc.karnataka.gov.in/23/subsidy-/en';
const KMDC_PORTAL = 'https://kmdconline.karnataka.gov.in/Portal/home';

const name = (en: string, kn: string, hi: string) =>
  t(`Swavalambi Sarathi (${en})`, `ಸ್ವಾವಲಂಬಿ ಸಾರಥಿ (${kn})`, `स्वावलंबी सारथी (${hi})`);

const karnataka = (url: string, quote: string): Condition => ({
  id: 'karnataka',
  label: t('You live in Karnataka', 'ನೀವು ಕರ್ನಾಟಕದಲ್ಲಿ ವಾಸಿಸುತ್ತೀರಿ', 'आप कर्नाटक में रहते हैं'),
  failReason: t('Only for residents of Karnataka.', 'ಕರ್ನಾಟಕದ ನಿವಾಸಿಗಳಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ कर्नाटक के निवासियों के लिए।'),
  source: { url, quote },
  all: [{ fact: 'district', op: 'neq', value: 'outside_karnataka' }],
});

const vehicle = (url: string, quote: string): Condition => ({
  id: 'vehicle',
  label: t('The money is for a vehicle for your business', 'ಹಣ ವ್ಯಾಪಾರಕ್ಕೆ ವಾಹನಕ್ಕಾಗಿ', 'पैसा कारोबार के लिए गाड़ी के लिए है'),
  failReason: t(
    'This scheme is only for buying a taxi or goods vehicle.',
    'ಈ ಯೋಜನೆ ಟ್ಯಾಕ್ಸಿ ಅಥವಾ ಸರಕು ವಾಹನ ಖರೀದಿಗೆ ಮಾತ್ರ.',
    'यह योजना सिर्फ़ टैक्सी या माल गाड़ी ख़रीदने के लिए है।',
  ),
  source: { url, quote },
  all: [{ fact: 'loan_purpose', op: 'eq', value: 'vehicle' }],
});

const licence = (url: string, quote: string): Condition => ({
  id: 'driving_licence',
  label: t('You have a driving licence', 'ನಿಮಗೆ ಚಾಲನಾ ಪರವಾನಗಿ ಇದೆ', 'आपके पास ड्राइविंग लाइसेंस है'),
  failReason: t(
    'You need a driving licence for the vehicle first.',
    'ಮೊದಲು ವಾಹನಕ್ಕೆ ಚಾಲನಾ ಪರವಾನಗಿ ಬೇಕು.',
    'पहले गाड़ी का ड्राइविंग लाइसेंस चाहिए।',
  ),
  source: { url, quote },
  all: [{ fact: 'driving_licence', op: 'eq', value: true }],
});

const age = (min: number, max: number, url: string, quote: string, extra?: { en: string; kn: string; hi: string }): Condition => ({
  id: `age_${min}_${max}`,
  label: t(`You are between ${min} and ${max}`, `ನಿಮಗೆ ${min} ರಿಂದ ${max} ವರ್ಷ`, `आपकी उम्र ${min} से ${max} साल है`),
  failReason: t(
    `Only for ages ${min} to ${max}.${extra ? ` ${extra.en}` : ''}`,
    `${min} ರಿಂದ ${max} ವರ್ಷದವರಿಗೆ ಮಾತ್ರ.${extra ? ` ${extra.kn}` : ''}`,
    `सिर्फ़ ${min} से ${max} साल की उम्र के लिए।${extra ? ` ${extra.hi}` : ''}`,
  ),
  source: { url, quote },
  all: [
    { fact: 'age', op: 'gte', value: min },
    { fact: 'age', op: 'lte', value: max },
  ],
});

const lakh = (n: number) => (n >= 100_000 ? `₹${n / 100_000} lakh` : `₹${n.toLocaleString('en-IN')}`);
const lakhKn = (n: number) => (n >= 100_000 ? `₹${n / 100_000} ಲಕ್ಷ` : `₹${n.toLocaleString('en-IN')}`);
const lakhHi = (n: number) => (n >= 100_000 ? `₹${n / 100_000} लाख` : `₹${n.toLocaleString('en-IN')}`);

const ruralUrbanIncome = (rural: number, urban: number, url: string, quote: string): Condition[] => [
  {
    id: 'income_rural',
    label: t(
      `Village: family income ${lakh(rural)} a year or less`,
      `ಹಳ್ಳಿ: ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ${lakhKn(rural)} ಅಥವಾ ಕಡಿಮೆ`,
      `गाँव: परिवार की सालाना आमदनी ${lakhHi(rural)} या कम`,
    ),
    failReason: t(
      `In villages the family income limit is ${lakh(rural)} a year.`,
      `ಹಳ್ಳಿಗಳಲ್ಲಿ ಕುಟುಂಬದ ಆದಾಯ ಮಿತಿ ವರ್ಷಕ್ಕೆ ${lakhKn(rural)}.`,
      `गाँवों में परिवार की आमदनी की सीमा ${lakhHi(rural)} सालाना है।`,
    ),
    source: { url, quote },
    when: [{ fact: 'area', op: 'eq', value: 'rural' }],
    all: [{ fact: 'family_income', op: 'lte', value: rural }],
  },
  {
    id: 'income_urban',
    label: t(
      `Town: family income ${lakh(urban)} a year or less`,
      `ಪಟ್ಟಣ: ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ${lakhKn(urban)} ಅಥವಾ ಕಡಿಮೆ`,
      `शहर: परिवार की सालाना आमदनी ${lakhHi(urban)} या कम`,
    ),
    failReason: t(
      `In towns the family income limit is ${lakh(urban)} a year.`,
      `ಪಟ್ಟಣಗಳಲ್ಲಿ ಕುಟುಂಬದ ಆದಾಯ ಮಿತಿ ವರ್ಷಕ್ಕೆ ${lakhKn(urban)}.`,
      `शहरों में परिवार की आमदनी की सीमा ${lakhHi(urban)} सालाना है।`,
    ),
    source: { url, quote },
    when: [{ fact: 'area', op: 'eq', value: 'urban' }],
    all: [{ fact: 'family_income', op: 'lte', value: urban }],
  },
];

const firstBenefit = (url: string, quote: string): Condition => ({
  id: 'first_benefit',
  label: t(
    'Your family has not had help from this corporation before',
    'ನಿಮ್ಮ ಕುಟುಂಬ ಈ ಹಿಂದೆ ಈ ನಿಗಮದಿಂದ ಸೌಲಭ್ಯ ಪಡೆದಿಲ್ಲ',
    'आपके परिवार को पहले इस निगम से मदद नहीं मिली',
  ),
  failReason: t(
    'Families that already got help from this corporation cannot get it again.',
    'ಈ ನಿಗಮದಿಂದ ಈಗಾಗಲೇ ಸೌಲಭ್ಯ ಪಡೆದ ಕುಟುಂಬಗಳಿಗೆ ಮತ್ತೆ ಸಿಗುವುದಿಲ್ಲ.',
    'जिन परिवारों को इस निगम से पहले मदद मिल चुकी है, उन्हें दोबारा नहीं मिलती।',
  ),
  source: { url, quote },
  all: [{ fact: 'corporation_benefit_before', op: 'eq', value: 'no' }],
});

const noGovtJob = (url: string, quote: string): Condition => ({
  id: 'no_govt_job',
  label: t('Nobody in your family has a government job', 'ನಿಮ್ಮ ಕುಟುಂಬದಲ್ಲಿ ಯಾರೂ ಸರ್ಕಾರಿ ನೌಕರಿಯಲ್ಲಿಲ್ಲ', 'आपके परिवार में किसी की सरकारी नौकरी नहीं है'),
  failReason: t(
    'Not for families with a government or public-sector employee.',
    'ಸರ್ಕಾರಿ ಅಥವಾ ಸಾರ್ವಜನಿಕ ವಲಯದ ನೌಕರರಿರುವ ಕುಟುಂಬಗಳಿಗೆ ಅಲ್ಲ.',
    'जिन परिवारों में सरकारी या सार्वजनिक क्षेत्र का कर्मचारी है, उनके लिए नहीं।',
  ),
  source: { url, quote },
  all: [{ fact: 'govt_employee_family', op: 'eq', value: false }],
});

const documents = [
  t('Aadhaar, linked to an active bank account', 'ಚಾಲ್ತಿ ಬ್ಯಾಂಕ್ ಖಾತೆಗೆ ಜೋಡಿಸಿದ ಆಧಾರ್', 'चालू बैंक खाते से जुड़ा आधार'),
  t('Caste or minority certificate and income certificate', 'ಜಾತಿ ಅಥವಾ ಅಲ್ಪಸಂಖ್ಯಾತ ಪ್ರಮಾಣಪತ್ರ ಮತ್ತು ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ', 'जाति या अल्पसंख्यक प्रमाणपत्र और आय प्रमाणपत्र'),
  t('Driving licence (and badge for a taxi)', 'ಚಾಲನಾ ಪರವಾನಗಿ (ಟ್ಯಾಕ್ಸಿಗೆ ಬ್ಯಾಡ್ಜ್)', 'ड्राइविंग लाइसेंस (टैक्सी के लिए बैज)'),
  t('Quotation for the vehicle from a dealer', 'ಡೀಲರ್‌ನಿಂದ ವಾಹನದ ದರಪಟ್ಟಿ', 'डीलर से गाड़ी का कोटेशन'),
  t('2 passport photos', '2 ಪಾಸ್‌ಪೋರ್ಟ್ ಭಾವಚಿತ್ರ', '2 पासपोर्ट फ़ोटो'),
];

const sevaSindhu = t(
  'Apply on Seva Sindhu (or at Grama One, Karnataka One or Bengaluru One) when the yearly call is open. A committee chooses the beneficiaries; the subsidy is paid only if a bank sanctions the vehicle loan.',
  'ವಾರ್ಷಿಕ ಅರ್ಜಿ ಆಹ್ವಾನ ತೆರೆದಿರುವಾಗ ಸೇವಾ ಸಿಂಧುವಿನಲ್ಲಿ (ಅಥವಾ ಗ್ರಾಮ ಒನ್, ಕರ್ನಾಟಕ ಒನ್, ಬೆಂಗಳೂರು ಒನ್‌ನಲ್ಲಿ) ಅರ್ಜಿ ಸಲ್ಲಿಸಿ. ಸಮಿತಿ ಫಲಾನುಭವಿಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡುತ್ತದೆ; ಬ್ಯಾಂಕ್ ವಾಹನ ಸಾಲ ಮಂಜೂರು ಮಾಡಿದರೆ ಮಾತ್ರ ಸಹಾಯಧನ.',
  'जब सालाना आवेदन खुला हो, सेवा सिंधु पर (या ग्राम वन, कर्नाटक वन, बेंगलुरु वन पर) आवेदन करें। समिति लाभार्थी चुनती है; बैंक गाड़ी का कर्ज़ मंज़ूर करे तभी सब्सिडी मिलती है।',
);

const ADCL_INCOME = 'ಅರ್ಜಿದಾರರ ಕುಟುಂಬದ ವಾರ್ಷಿಕ ವರಮಾನವು ರೂ.1,50,೦೦೦/-ಗ್ರಾಮೀಣ ಹಾಗೂ ರೂ.2,೦೦,೦೦೦/- ನಗರ ಪ್ರದೇಶದವರಿಗೆ ಮಿತಿಯೊಳಗಿರಬೇಕು.';
const ADCL_BENEFIT =
  'ಸ್ವಾವಲಂಬಿ ಸಾರಥಿ ಯೋಜನೆಯಡಿ ಸರಕು ಸಾಗಾಣಿಕೆ/ಟ್ಯಾಕ್ಸಿ (ಹಳದಿ ಬೋರ್ಡ್) ವಾಹನಗಳಿಗೆ ಯೋಜನಾ ವೆಚ್ಚದ ಶೇ.75ರಷ್ಟು ಅಥವಾ ಗರಿಷ್ಟ ರೂ.4.00 ಲಕ್ಷಗಳವರೆಗೆ ಸಹಾಯಧನವನ್ನು ಮಂಜೂರು ಮಾಡಿ ಬ್ಯಾಂಕ್‌ ಸಹಯೋಗದೊಂದಿಗೆ ಯೋಜನೆಯನ್ನು ಅನುಷ್ಟಾನಗೊಳಿಸಲಾಗುವುದು.';

export const sarathiSc: SchemeData = {
  id: 'swavalambi-sarathi-sc',
  name: name('SC', 'ಪ.ಜಾ', 'SC'),
  runBy: t(
    'Dr. B.R. Ambedkar Development Corporation and the other SC corporations, with a bank',
    'ಡಾ. ಬಿ.ಆರ್. ಅಂಬೇಡ್ಕರ್ ಅಭಿವೃದ್ಧಿ ನಿಗಮ ಮತ್ತು ಇತರ ಪ.ಜಾ ನಿಗಮಗಳು, ಬ್ಯಾಂಕ್ ಸಹಯೋಗದೊಂದಿಗೆ',
    'डॉ. बी.आर. अंबेडकर विकास निगम और दूसरे SC निगम, बैंक के साथ',
  ),
  level: 'karnataka',
  benefitType: 'subsidy',
  benefit: t(
    'A subsidy of 75% of the price of a goods vehicle or yellow-board taxi, up to ₹4 lakh. The rest is a bank loan.',
    'ಸರಕು ವಾಹನ ಅಥವಾ ಹಳದಿ ಬೋರ್ಡ್ ಟ್ಯಾಕ್ಸಿಯ ಬೆಲೆಯ ಶೇ.75 ಸಹಾಯಧನ, ಗರಿಷ್ಠ ₹4 ಲಕ್ಷ. ಉಳಿದದ್ದು ಬ್ಯಾಂಕ್ ಸಾಲ.',
    'माल गाड़ी या पीले बोर्ड वाली टैक्सी की क़ीमत की 75% सब्सिडी, ₹4 लाख तक। बाक़ी बैंक कर्ज़।',
  ),
  conditions: [
    {
      id: 'sc',
      label: t('You belong to a Scheduled Caste', 'ನೀವು ಪರಿಶಿಷ್ಟ ಜಾತಿಗೆ ಸೇರಿದವರು', 'आप अनुसूचित जाति से हैं'),
      failReason: t('This version is for Scheduled Castes.', 'ಈ ಆವೃತ್ತಿ ಪರಿಶಿಷ್ಟ ಜಾತಿಯವರಿಗೆ.', 'यह रूप अनुसूचित जाति के लिए है।'),
      source: { url: ADCL, quote: 'ಅರ್ಜಿದಾರರು ಪರಿಶಿಷ್ಟ ಜಾತಿಗೆ ಸೇರಿದವರಾಗಿರಬೇಕು.' },
      all: [{ fact: 'social_category', op: 'eq', value: 'sc' }],
    },
    karnataka(ADCL, 'ಕರ್ನಾಟಕ ರಾಜ್ಯದ ನಿವಾಸಿಯಾಗಿರಬೇಕು.'),
    vehicle(ADCL, ADCL_BENEFIT),
    licence(ADCL, 'ವಾಹನದ ಉದ್ದೇಶವಾದಲ್ಲಿ ವಾಹನ ಚಾಲನ ಪರವಾನಗಿ ಹೊಂದಿರತಕ್ಕದ್ದು.'),
    age(21, 56, ADCL, 'ಅರ್ಜಿದಾರರು 21 ವರ್ಷದಿಂದ 56 ವರ್ಷದಯೊಳಗಿರಬೇಕು.'),
    ...ruralUrbanIncome(150_000, 200_000, ADCL, ADCL_INCOME),
  ],
  documents,
  howToApply: sevaSindhu,
  applyUrl: 'https://sevasindhu.karnataka.gov.in/',
  window: {
    kind: 'unconfirmed',
    note: t(
      'The 2026-27 SC call gave 30 November 2026 as the last date. News reports say it was extended to 15 December 2026, but the corporation has not posted this. Check on Seva Sindhu or at the district office now.',
      '2026-27ರ ಪ.ಜಾ ಅರ್ಜಿ ಆಹ್ವಾನದಲ್ಲಿ ಕೊನೆಯ ದಿನಾಂಕ 30 ನವೆಂಬರ್ 2026. 15 ಡಿಸೆಂಬರ್ 2026ರವರೆಗೆ ವಿಸ್ತರಿಸಲಾಗಿದೆ ಎಂದು ಸುದ್ದಿಗಳು ಹೇಳುತ್ತವೆ, ಆದರೆ ನಿಗಮ ಇದನ್ನು ಪ್ರಕಟಿಸಿಲ್ಲ. ಈಗಲೇ ಸೇವಾ ಸಿಂಧು ಅಥವಾ ಜಿಲ್ಲಾ ಕಚೇರಿಯಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.',
      '2026-27 के SC आवेदन में आख़िरी तारीख़ 30 नवंबर 2026 थी। ख़बरों के मुताबिक़ इसे 15 दिसंबर 2026 तक बढ़ाया गया है, पर निगम ने यह नहीं छापा। अभी सेवा सिंधु या ज़िला दफ़्तर में पता करें।',
    ),
  },
  sources: [
    { title: 'ADCL: Swavalambi Sarathi (Kannada)', url: ADCL },
    { title: 'Extension to 15 December 2026 (news report, suddione.com, not a government source)', url: ADCL_EXTENSION_NEWS, date: '2026-12-06' },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'SC driver in a town wanting a goods vehicle: eligible',
      facts: { social_category: 'sc', district: 'tumakuru', area: 'urban', age: 30, family_income: 180_000, loan_purpose: 'vehicle', driving_licence: true },
      expect: 'eligible',
    },
    {
      name: 'No licence yet: not eligible',
      facts: { social_category: 'sc', district: 'tumakuru', area: 'urban', age: 30, family_income: 180_000, loan_purpose: 'vehicle', driving_licence: false },
      expect: 'not_eligible',
      because: ['driving_licence'],
    },
    {
      name: 'Money for stock: not eligible',
      facts: { social_category: 'sc', district: 'tumakuru', area: 'urban', age: 30, family_income: 180_000, loan_purpose: 'stock' },
      expect: 'not_eligible',
      because: ['vehicle'],
    },
  ],
};

const VALMIKI_SARATHI =
  'ಈ ಯೋಜನೆಯಡಿ ಪರಿಶಿಷ್ಟ ಪಂಗಡದ ಯುವಕ/ಯುವತಿಯರಲ್ಲಿ ಸ್ವ-ಉದ್ಯೋಗವನ್ನು ಉತ್ತೇಜಿಸಲು ಸರಕು ಸಾಗಾಣಿಕೆ ವಾಹನ ಖರೀದಿ ಉದ್ದೇಶದ ಜೊತೆಗೆ ಸಾರಿಗೆ ವಾಹನ, ಟ್ರಾಕ್ಟ್‌ರ್ ಹಾಗೂ ಇತರೆ ವ್ಯಾಪಾರ ಉದ್ದೇಶಗಳಿಗೆ ಘಟಕ ವೆಚ್ಚದಲ್ಲಿ ಶೇ.70 ರಷ್ಟು ಅಥವಾ ಗರಿಷ್ಟ ರೂ.4.00 ಲಕ್ಷಗಳ ಸಹಾಯಧನವಾಗಿದ್ದು, ಉಳಿದ ಮೊತ್ತ ಬ್ಯಾಂಕ್ ಸಾಲವಾಗಿರುತ್ತದೆ.';

export const sarathiSt: SchemeData = {
  id: 'swavalambi-sarathi-st',
  name: name('ST', 'ಪ.ಪಂ', 'ST'),
  runBy: t(
    'Karnataka Maharshi Valmiki ST Development Corporation, with a bank',
    'ಕರ್ನಾಟಕ ಮಹರ್ಷಿ ವಾಲ್ಮೀಕಿ ಪ.ಪಂ ಅಭಿವೃದ್ಧಿ ನಿಗಮ, ಬ್ಯಾಂಕ್ ಸಹಯೋಗದೊಂದಿಗೆ',
    'कर्नाटक महर्षि वाल्मीकि ST विकास निगम, बैंक के साथ',
  ),
  level: 'karnataka',
  benefitType: 'subsidy',
  benefit: t(
    'A subsidy of 70% (75% on the 2025-26 poster) of the price of a goods vehicle, taxi or tractor, up to ₹4 lakh. The rest is a bank loan.',
    'ಸರಕು ವಾಹನ, ಟ್ಯಾಕ್ಸಿ ಅಥವಾ ಟ್ರಾಕ್ಟರ್ ಬೆಲೆಯ ಶೇ.70 (2025-26ರ ಪೋಸ್ಟರ್‌ನಲ್ಲಿ ಶೇ.75) ಸಹಾಯಧನ, ಗರಿಷ್ಠ ₹4 ಲಕ್ಷ. ಉಳಿದದ್ದು ಬ್ಯಾಂಕ್ ಸಾಲ.',
    'माल गाड़ी, टैक्सी या ट्रैक्टर की क़ीमत की 70% (2025-26 के पोस्टर में 75%) सब्सिडी, ₹4 लाख तक। बाक़ी बैंक कर्ज़।',
  ),
  conditions: [
    {
      id: 'st',
      label: t('You belong to a Scheduled Tribe', 'ನೀವು ಪರಿಶಿಷ್ಟ ಪಂಗಡಕ್ಕೆ ಸೇರಿದವರು', 'आप अनुसूचित जनजाति से हैं'),
      failReason: t('This version is for Scheduled Tribes.', 'ಈ ಆವೃತ್ತಿ ಪರಿಶಿಷ್ಟ ಪಂಗಡದವರಿಗೆ.', 'यह रूप अनुसूचित जनजाति के लिए है।'),
      source: { url: VALMIKI_ELIGIBILITY, quote: 'ಅರ್ಜಿದಾರರು ಪರಿಶಿಷ್ಟ ಪಂಗಡಕ್ಕೆ ಸೇರಿದವರಾಗಿರಬೇಕು.' },
      all: [{ fact: 'social_category', op: 'eq', value: 'st' }],
    },
    karnataka(VALMIKI_ELIGIBILITY, 'ಕರ್ನಾಟಕ ರಾಜ್ಯದ ನಿವಾಸಿಯಾಗಿರಬೇಕು.'),
    vehicle(VALMIKI, VALMIKI_SARATHI),
    licence(
      VALMIKI_ELIGIBILITY,
      'ಉದ್ಯಮಶೀಲತಾ ಯೋಜನೆಯಡಿ ಅರ್ಜಿದಾರರ ವಯೋಮಿತಿ ಕನಿಷ್ಠ 21 ರಿಂದ ಗರಿಷ್ಟ 56 ವರ್ಷಗಳ ವಯೋಮಾನದವರಾಗಿರಬೇಕು ಹಾಗೂ ಅರ್ಜಿದಾರರು ವಾಹನ ಚಾಲನೆ ಪರವಾನಗಿ ಹೊಂದಿರಬೇಕು.',
    ),
    age(21, 50, VALMIKI, 'ಅರ್ಜಿದಾರರು 21 ವರ್ಷದಿಂದ 50 ವರ್ಷದವರೆಗಿನ ವಯೋಮಾನದವರಾಗಿರಬೇಕು.', {
      en: 'Another page of the corporation says up to 56; ask the district office.',
      kn: 'ನಿಗಮದ ಇನ್ನೊಂದು ಪುಟ 56ರವರೆಗೆ ಎನ್ನುತ್ತದೆ; ಜಿಲ್ಲಾ ಕಚೇರಿಯಲ್ಲಿ ಕೇಳಿ.',
      hi: 'निगम का दूसरा पेज 56 तक कहता है; ज़िला दफ़्तर से पूछें।',
    }),
    ...ruralUrbanIncome(
      150_000,
      200_000,
      VALMIKI,
      'ಅರ್ಜಿದಾರರ ಕುಟುಂಬದ ವಾರ್ಷಿಕ ವರಮಾನವು ಗ್ರಾಮೀಣ ಪ್ರದೇಶದವರಿಗೆ ರೂ.1.50 ಲಕ್ಷ ಹಾಗೂ ನಗರ ಪ್ರದೇಶದವರಿಗೆ ರೂ.2.00 ಲಕ್ಷಗಳ ಮಿತಿಯೊಳಗಿರಬೇಕು.',
    ),
    noGovtJob(VALMIKI_ELIGIBILITY, 'ಅರ್ಜಿದಾರರು/ ಕುಟುಂಬದ ಅವಲಂಬಿತ ಯಾವುದೇ ಸದಸ್ಯರು ಸರ್ಕಾರಿ/ಅರೆ ಸರ್ಕಾರಿ ನೌಕರಿಯಲ್ಲಿರಬಾರದು'),
    firstBenefit(
      VALMIKI_ELIGIBILITY,
      'ಅರ್ಜಿದಾರರು/ ಕುಟುಂಬದ ಅವಲಂಬಿತ ಯಾವುದೇ ಸದಸ್ಯರು ಈ ಹಿಂದೆ ನಿಗಮದಿಂದ ಸೌಲಭ್ಯ ಪಡೆದಿದ್ದಲ್ಲಿ, ಅಂತಹ ಫಲಾನುಭವಿಗಳು ಅರ್ಹರಿರುವುದಿಲ್ಲ.',
    ),
  ],
  documents,
  howToApply: sevaSindhu,
  applyUrl: 'https://sevasindhu.karnataka.gov.in/',
  window: {
    kind: 'unconfirmed',
    note: t(
      'News reports gave 17 October 2026 as the last date for 2026-27, so it is probably closed. The corporation has not posted a 2026-27 notice. Ask the district office when the next call opens.',
      '2026-27ರ ಕೊನೆಯ ದಿನಾಂಕ 17 ಅಕ್ಟೋಬರ್ 2026 ಎಂದು ಸುದ್ದಿಗಳು ಹೇಳಿದ್ದವು, ಆದ್ದರಿಂದ ಬಹುಶಃ ಮುಚ್ಚಿದೆ. ನಿಗಮ 2026-27ರ ಪ್ರಕಟಣೆ ಹಾಕಿಲ್ಲ. ಮುಂದಿನ ಆಹ್ವಾನ ಯಾವಾಗ ಎಂದು ಜಿಲ್ಲಾ ಕಚೇರಿಯಲ್ಲಿ ಕೇಳಿ.',
      'ख़बरों में 2026-27 की आख़िरी तारीख़ 17 अक्टूबर 2026 बताई गई थी, इसलिए शायद बंद है। निगम ने 2026-27 की सूचना नहीं डाली। अगला आवेदन कब खुलेगा, ज़िला दफ़्तर से पूछें।',
    ),
  },
  sources: [
    { title: 'Valmiki corporation: self-employment programmes (Kannada)', url: VALMIKI },
    { title: 'Valmiki corporation: general eligibility (Kannada)', url: VALMIKI_ELIGIBILITY },
    { title: '2026-27 call, last date 17 October 2026 (news report, suddione.com, not a government source)', url: VALMIKI_CALL_NEWS, date: '2026-09-22' },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'ST driver in a village, first time: eligible',
      facts: {
        social_category: 'st', district: 'ballari', area: 'rural', age: 28, family_income: 140_000, loan_purpose: 'vehicle',
        driving_licence: true, govt_employee_family: false, corporation_benefit_before: 'no',
      },
      expect: 'eligible',
    },
    {
      name: 'Aged 53: not eligible',
      facts: {
        social_category: 'st', district: 'ballari', area: 'rural', age: 53, family_income: 140_000, loan_purpose: 'vehicle',
        driving_licence: true, govt_employee_family: false, corporation_benefit_before: 'no',
      },
      expect: 'not_eligible',
      because: ['age_21_50'],
    },
  ],
};

const DBCDC_PARAGRAPH =
  'ಸೌಲಭ್ಯ ಪಡೆಯ ಬಯಸುವವರು ಹಿಂದುಳಿದ ವರ್ಗಗಳ ಪ್ರವರ್ಗ-1, 2ಎ, 3ಎ ಮತ್ತು 3ಬಿಗೆ ಸೇರಿದವರಾಗಿರಬೇಕು. ಕುಟುಂಬದ ವಾರ್ಷಿಕ ವರಮಾನ ಗ್ರಾಮಾಂತರ ಪ್ರದೇಶದವರಿಗೆ ರೂ.98,000/-ಗಳು ಪಟ್ಟಣ ಪ್ರದೇಶದವರಿಗೆ ರೂ.1,20,000/-ಗಳ ಒಳಗಿರಬೇಕು, ಅರ್ಜಿದಾರರ ವಯಸ್ಸು 21 ರಿಂದ 45 ವರ್ಷಗಳ ಮಿತಿಯಲ್ಲಿರಬೇಕು.';

export const sarathiBc: SchemeData = {
  id: 'swavalambi-sarathi-bc',
  name: name('backward classes', 'ಹಿಂದುಳಿದ ವರ್ಗಗಳು', 'पिछड़े वर्ग'),
  runBy: t(
    'D. Devaraj Urs Backward Classes Development Corporation, with a bank',
    'ಡಿ. ದೇವರಾಜ ಅರಸು ಹಿಂದುಳಿದ ವರ್ಗಗಳ ಅಭಿವೃದ್ಧಿ ನಿಗಮ, ಬ್ಯಾಂಕ್ ಸಹಯೋಗದೊಂದಿಗೆ',
    'डी. देवराज अरसु पिछड़ा वर्ग विकास निगम, बैंक के साथ',
  ),
  level: 'karnataka',
  benefitType: 'subsidy',
  benefit: t(
    'A subsidy of 50% of the price of a four-wheeler (taxi, Tata Ace, goods vehicle), up to ₹3 lakh. The rest is a bank loan.',
    'ನಾಲ್ಕು ಚಕ್ರದ ವಾಹನದ (ಟ್ಯಾಕ್ಸಿ, ಟಾಟಾ ಏಸ್, ಸರಕು ವಾಹನ) ಬೆಲೆಯ ಶೇ.50 ಸಹಾಯಧನ, ಗರಿಷ್ಠ ₹3 ಲಕ್ಷ. ಉಳಿದದ್ದು ಬ್ಯಾಂಕ್ ಸಾಲ.',
    'चार पहिया गाड़ी (टैक्सी, टाटा एस, माल गाड़ी) की क़ीमत की 50% सब्सिडी, ₹3 लाख तक। बाक़ी बैंक कर्ज़।',
  ),
  conditions: [
    {
      id: 'bc_category',
      label: t(
        'You are backward class Category 1, 2A, 3A or 3B',
        'ನೀವು ಹಿಂದುಳಿದ ವರ್ಗದ ಪ್ರವರ್ಗ-1, 2ಎ, 3ಎ ಅಥವಾ 3ಬಿ',
        'आप पिछड़ा वर्ग प्रवर्ग-1, 2ए, 3ए या 3बी से हैं',
      ),
      failReason: t(
        'This version is for backward-class Categories 1, 2A, 3A and 3B.',
        'ಈ ಆವೃತ್ತಿ ಹಿಂದುಳಿದ ವರ್ಗಗಳ ಪ್ರವರ್ಗ-1, 2ಎ, 3ಎ ಮತ್ತು 3ಬಿಗೆ.',
        'यह रूप पिछड़ा वर्ग प्रवर्ग-1, 2ए, 3ए और 3बी के लिए है।',
      ),
      source: { url: DBCDC_NOTICE, quote: DBCDC_PARAGRAPH },
      all: [
        { fact: 'social_category', op: 'eq', value: 'obc' },
        { fact: 'bc_category', op: 'in', value: ['cat_1', 'cat_2a', 'cat_3a', 'cat_3b'] },
      ],
    },
    {
      id: 'not_own_corporation',
      label: t('Your community does not have its own corporation', 'ನಿಮ್ಮ ಸಮುದಾಯಕ್ಕೆ ಪ್ರತ್ಯೇಕ ನಿಗಮವಿಲ್ಲ', 'आपके समुदाय का अपना अलग निगम नहीं है'),
      failReason: t(
        'Your community is served by its own development corporation. Apply there instead.',
        'ನಿಮ್ಮ ಸಮುದಾಯಕ್ಕೆ ಅದರದೇ ಅಭಿವೃದ್ಧಿ ನಿಗಮವಿದೆ. ಅಲ್ಲಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.',
        'आपके समुदाय का अपना विकास निगम है। वहाँ आवेदन करें।',
      ),
      source: {
        url: DBCDC_NOTICE,
        quote:
          'ಈ ಮೇಲ್ಕಂಡ ಎಲ್ಲಾ ಯೋಜನೆಗಳು ವಿಶ್ವಕರ್ಮ, ಉಪ್ಪಾರ, ಅಂಬಿಗ, ಸವಿತಾ, ಮಡಿವಾಳ, ಅಲೆಮಾರಿ ಮತ್ತು ಅರೆ ಅಲೆಮಾರಿ ಸಮುದಾಯ, ಒಕ್ಕಲಿಗ, ಲಿಂಗಾಯತ, ಕಾಡುಗೊಲ್ಲ, ಮರಾಠ, ತಿಗಳ, ಗಾಣಿಗ, ಕುಂಬಾರ, ಹಡಪದ ಕೊಡವ ಮತ್ತು ಈಡಿಗ ಇದರ ಉಪ ಸಮುದಾಯಗಳು ಹೊರತುಪಡಿಸಿ ಹಿಂದುಳಿದ ವರ್ಗಗಳ ಪ್ರವರ್ಗ-1, 2ಎ, 3ಎ ಮತ್ತು 3ಬಿ ನಲ್ಲಿ ಉಳಿದ ಸಮುದಾಯಗಳಿಗೆ ಅನ್ವಯವಾಗುತ್ತದೆ.',
      },
      when: [{ fact: 'social_category', op: 'eq', value: 'obc' }],
      all: [{ fact: 'bc_own_corporation', op: 'eq', value: false }],
    },
    vehicle(
      DBCDC,
      'ಸ್ವಾವಲಂಬಿ ಸಾರಥಿ ಯೋಜನೆಯಡಿ ನಾಲ್ಕು ಚಕ್ರಗಳ ವಾಹನವನ್ನು (ಟ್ಯಾಕ್ಸಿ, ಟಾಟಾ ಎಸಿ, ಗೂಡ್ಸ್ ವಾಹನ ಇತ್ಯಾದಿ ನಾಲ್ಕು ಚಕ್ರಗಳ ವಾಹನ) ಖರೀದಿಸಲು ವಾಹನದ ಘಟಕ ವೆಚ್ಚ ಶೇ.50ರಷ್ಟು ಅಥವಾ ಗರಿಷ್ಠ ರೂ.3.00 ಲಕ್ಷಗಳ ವರೆಗೆ ಇವುಗಳಲ್ಲಿ ಯಾವುದು ಕಡಿಮೆಯೋ ಅಷ್ಟು ಸಹಾಯಧನವನ್ನು ನಿಗಮದಿಂದ ಮಂಜೂರು ಮಾಡುವುದು.',
    ),
    licence(DBCDC_NOTICE, 'ಈ ಯೋಜನೆಯಲ್ಲಿ ಆರ್ಥಿಕ ಸಹಾಯ ಪಡೆಯಲು ಇಚ್ಚಿಸುವ ಅರ್ಜಿದಾರರು ಲಘು ವಾಹನ ಚಾಲನ ಪರವಾನಗಿಯನ್ನು ಹೊಂದಿರಬೇಕು.'),
    age(21, 45, DBCDC_NOTICE, DBCDC_PARAGRAPH),
    ...ruralUrbanIncome(98_000, 120_000, DBCDC_NOTICE, DBCDC_PARAGRAPH),
    firstBenefit(
      DBCDC_NOTICE,
      'ಒಂದು ಬಾರಿ ನಿಗಮದ ಯಾವುದಾದರೂ ಯೋಜನೆಯಲ್ಲಿ ಪ್ರಯೋಜನ ಪಡೆದಿದ್ದಲ್ಲಿ ಅಂತಹವರು ಹಾಗೂ ಅವರ ಕುಟುಂಬದವರು ಮತ್ತೊಮ್ಮೆ ಸೌಲಭ್ಯ ಕೋರಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಲು ಅರ್ಹರಿರುವುದಿಲ್ಲ.',
    ),
  ],
  documents,
  howToApply: sevaSindhu,
  applyUrl: 'https://sevasindhu.karnataka.gov.in/',
  window: {
    kind: 'periodic',
    opens: '2026-09-01',
    closes: '2026-10-15',
    note: t(
      'The 2026-27 call ran from 1 September to 15 October 2026 and is closed. The next call usually comes around August–September.',
      '2026-27ರ ಅರ್ಜಿ ಆಹ್ವಾನ 1 ಸೆಪ್ಟೆಂಬರ್‌ನಿಂದ 15 ಅಕ್ಟೋಬರ್ 2026ರವರೆಗೆ ಇತ್ತು, ಈಗ ಮುಚ್ಚಿದೆ. ಮುಂದಿನ ಆಹ್ವಾನ ಸಾಮಾನ್ಯವಾಗಿ ಆಗಸ್ಟ್–ಸೆಪ್ಟೆಂಬರ್‌ನಲ್ಲಿ.',
      '2026-27 का आवेदन 1 सितंबर से 15 अक्टूबर 2026 तक था और बंद हो गया। अगला आवेदन आमतौर पर अगस्त–सितंबर में आता है।',
    ),
  },
  sources: [
    { title: 'DBCDC: Swavalambi Sarathi (Kannada)', url: DBCDC },
    { title: 'DBCDC 2026-27 call, Vijayavani 1 September 2026 (newspaper notice image)', url: DBCDC_NOTICE, date: '2026-09-01' },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'Category 1 driver aged 30 in a village: eligible',
      facts: {
        social_category: 'obc', bc_category: 'cat_1', bc_own_corporation: false, district: 'koppal', area: 'rural', age: 30,
        family_income: 90_000, loan_purpose: 'vehicle', driving_licence: true, corporation_benefit_before: 'no',
      },
      expect: 'eligible',
    },
    {
      name: 'Aged 50: not eligible',
      facts: {
        social_category: 'obc', bc_category: 'cat_1', bc_own_corporation: false, district: 'koppal', area: 'rural', age: 50,
        family_income: 90_000, loan_purpose: 'vehicle', driving_licence: true, corporation_benefit_before: 'no',
      },
      expect: 'not_eligible',
      because: ['age_21_45'],
    },
  ],
};

export const sarathiMinority: SchemeData = {
  id: 'swavalambi-sarathi-minority',
  name: name('minorities', 'ಅಲ್ಪಸಂಖ್ಯಾತರು', 'अल्पसंख्यक'),
  runBy: t(
    'Karnataka Minorities Development Corporation, with a bank',
    'ಕರ್ನಾಟಕ ಅಲ್ಪಸಂಖ್ಯಾತರ ಅಭಿವೃದ್ಧಿ ನಿಗಮ, ಬ್ಯಾಂಕ್ ಸಹಯೋಗದೊಂದಿಗೆ',
    'कर्नाटक अल्पसंख्यक विकास निगम, बैंक के साथ',
  ),
  level: 'karnataka',
  benefitType: 'subsidy',
  benefit: t(
    'A subsidy of 50% of the price of a passenger autorickshaw, goods vehicle or taxi, up to ₹3 lakh. You pay 10%; the rest is a bank loan.',
    'ಪ್ರಯಾಣಿಕ ಆಟೋರಿಕ್ಷಾ, ಸರಕು ವಾಹನ ಅಥವಾ ಟ್ಯಾಕ್ಸಿ ಬೆಲೆಯ ಶೇ.50 ಸಹಾಯಧನ, ಗರಿಷ್ಠ ₹3 ಲಕ್ಷ. ನೀವು ಶೇ.10 ಕೊಡಬೇಕು; ಉಳಿದದ್ದು ಬ್ಯಾಂಕ್ ಸಾಲ.',
    'सवारी ऑटो, माल गाड़ी या टैक्सी की क़ीमत की 50% सब्सिडी, ₹3 लाख तक। आप 10% देंगे; बाक़ी बैंक कर्ज़।',
  ),
  conditions: [
    {
      id: 'minority',
      label: t('You belong to a religious minority', 'ನೀವು ಧಾರ್ಮಿಕ ಅಲ್ಪಸಂಖ್ಯಾತರು', 'आप धार्मिक अल्पसंख्यक हैं'),
      failReason: t('This version is for religious minorities.', 'ಈ ಆವೃತ್ತಿ ಧಾರ್ಮಿಕ ಅಲ್ಪಸಂಖ್ಯಾತರಿಗೆ.', 'यह रूप धार्मिक अल्पसंख्यकों के लिए है।'),
      source: { url: KMDC, quote: '(A) Applicants must belong to State Religious Minority Community.' },
      all: [{ fact: 'is_minority', op: 'eq', value: true }],
    },
    {
      id: 'not_christian',
      label: t('You are Muslim, Buddhist, Jain, Sikh or Parsi', 'ನೀವು ಮುಸ್ಲಿಂ, ಬೌದ್ಧ, ಜೈನ, ಸಿಖ್ ಅಥವಾ ಪಾರ್ಸಿ', 'आप मुस्लिम, बौद्ध, जैन, सिख या पारसी हैं'),
      failReason: t(
        'Christians are now served by the Karnataka Christian Community Development Corporation.',
        'ಕ್ರೈಸ್ತರಿಗೆ ಈಗ ಕರ್ನಾಟಕ ಕ್ರೈಸ್ತ ಸಮುದಾಯ ಅಭಿವೃದ್ಧಿ ನಿಗಮ ಸೇವೆ ನೀಡುತ್ತದೆ.',
        'ईसाइयों के लिए अब कर्नाटक ईसाई समुदाय विकास निगम है।',
      ),
      source: { url: KMDC_PORTAL, quote: 'RELIGIOUS MINORITIES IN KARNATAKA: Muslims, Buddhists, Jains, Sikhs, Parsis' },
      when: [{ fact: 'is_minority', op: 'eq', value: true }],
      all: [{ fact: 'minority_religion', op: 'in', value: ['muslim', 'buddhist', 'jain', 'sikh', 'parsi'] }],
    },
    karnataka(KMDC, '(B) The applicant must be a permanent resident of the State.'),
    vehicle(
      KMDC,
      'Those beneficiaries who are sanctioned / approved for loan from the Banks for the purchase of Passenger Autorickshaw / Goods Vehicle / Taxi will be provided a subsidy of 50% of the value of the vehicle or a maximum subsidy of Rs. 3.00 Lakhs.',
    ),
    licence(KMDC, '(F) Applicant must possess relevant driving License issued by the Regional Transport Authority.'),
    age(18, 55, KMDC, '(C) The age limit of the applicant should be between 18 and 55 years.'),
    {
      id: 'income_6_lakh',
      label: t('Family income ₹6 lakh a year or less', 'ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ₹6 ಲಕ್ಷ ಅಥವಾ ಕಡಿಮೆ', 'परिवार की सालाना आमदनी ₹6 लाख या कम'),
      failReason: t('The family income limit is ₹6 lakh a year.', 'ಕುಟುಂಬದ ಆದಾಯ ಮಿತಿ ವರ್ಷಕ್ಕೆ ₹6 ಲಕ್ಷ.', 'परिवार की आमदनी की सीमा ₹6 लाख सालाना है।'),
      source: { url: KMDC, quote: '(D) Family income from all sources should be within Rs. 6.00 lakh per annum.' },
      all: [{ fact: 'family_income', op: 'lte', value: 600_000 }],
    },
    noGovtJob(KMDC, "(E) No member of the applicant's family should be an employee of the State/Central/ Government Public Sector Units."),
  ],
  documents: [
    ...documents,
    t(
      'Affidavit that your family has not taken a vehicle loan under any state scheme',
      'ನಿಮ್ಮ ಕುಟುಂಬ ಯಾವುದೇ ರಾಜ್ಯ ಯೋಜನೆಯಡಿ ವಾಹನ ಸಾಲ ಪಡೆದಿಲ್ಲ ಎಂಬ ಪ್ರಮಾಣಪತ್ರ',
      'हलफ़नामा कि आपके परिवार ने किसी राज्य योजना में गाड़ी का कर्ज़ नहीं लिया',
    ),
  ],
  howToApply: t(
    'Apply on the KMDC online portal (kmdconline.karnataka.gov.in) when the call is open. A district committee chooses the beneficiaries. Not for families who already took a vehicle loan under any state scheme. Permits are needed for passenger autos in towns. Help: 8277799990.',
    'ಆಹ್ವಾನ ತೆರೆದಿರುವಾಗ ನಿಗಮದ ಆನ್‌ಲೈನ್ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ (kmdconline.karnataka.gov.in) ಅರ್ಜಿ ಸಲ್ಲಿಸಿ. ಜಿಲ್ಲಾ ಸಮಿತಿ ಫಲಾನುಭವಿಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡುತ್ತದೆ. ಯಾವುದೇ ರಾಜ್ಯ ಯೋಜನೆಯಡಿ ಈಗಾಗಲೇ ವಾಹನ ಸಾಲ ಪಡೆದ ಕುಟುಂಬಗಳಿಗೆ ಅಲ್ಲ. ಪಟ್ಟಣಗಳಲ್ಲಿ ಪ್ರಯಾಣಿಕ ಆಟೋಗೆ ಪರ್ಮಿಟ್ ಬೇಕು. ಸಹಾಯ: 8277799990.',
    'आवेदन खुला हो तब निगम के ऑनलाइन पोर्टल (kmdconline.karnataka.gov.in) पर आवेदन करें। ज़िला समिति लाभार्थी चुनती है। जिन परिवारों ने किसी राज्य योजना में पहले गाड़ी का कर्ज़ लिया है, उनके लिए नहीं। शहरों में सवारी ऑटो के लिए परमिट चाहिए। मदद: 8277799990।',
  ),
  applyUrl: KMDC_PORTAL,
  window: {
    kind: 'periodic',
    closes: '2026-09-17',
    note: t(
      'The 2026-27 KMDC call closed on 17 September 2026. The next call is usually announced around August–September.',
      '2026-27ರ ನಿಗಮದ ಅರ್ಜಿ ಆಹ್ವಾನ 17 ಸೆಪ್ಟೆಂಬರ್ 2026ಕ್ಕೆ ಮುಚ್ಚಿದೆ. ಮುಂದಿನ ಆಹ್ವಾನ ಸಾಮಾನ್ಯವಾಗಿ ಆಗಸ್ಟ್–ಸೆಪ್ಟೆಂಬರ್‌ನಲ್ಲಿ.',
      '2026-27 का निगम का आवेदन 17 सितंबर 2026 को बंद हो गया। अगला आवेदन आमतौर पर अगस्त–सितंबर में आता है।',
    ),
  },
  sources: [
    { title: 'KMDC: vehicle subsidy (Swavalambi Sarathi)', url: KMDC },
    { title: 'KMDC online portal: notice of last date 17 September 2026', url: KMDC_PORTAL, date: '2026-12-07' },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'Muslim auto driver, ₹3 lakh income: eligible',
      facts: {
        is_minority: true, minority_religion: 'muslim', district: 'kalaburagi', age: 35, family_income: 300_000,
        loan_purpose: 'vehicle', driving_licence: true, govt_employee_family: false,
      },
      expect: 'eligible',
    },
    {
      name: 'Religion not asked yet: maybe',
      facts: { is_minority: true, district: 'kalaburagi', age: 35, family_income: 300_000, loan_purpose: 'vehicle', driving_licence: true, govt_employee_family: false },
      expect: 'maybe',
      because: ['not_christian'],
    },
  ],
};
