import type { SchemeData } from '../scheme.schema.js';
import { t } from './text.js';

/**
 * Prerana (micro-credit) for self-help groups of SC or ST women. The group applies; until groups can apply in Saathi
 * (Phase 6, group part), a member is matched on her own answers and told that her group applies.
 */
const ADCL = 'https://adcl.karnataka.gov.in/25/micro-credit-scheme/kn';
const ADCL_POSTER = 'https://adcl.karnataka.gov.in/uploads/media_to_upload1793181082.jpg';
const ADCL_EXTENSION_NEWS = 'https://suddione.com/attention-people-of-the-state-the-application-submission-period-for-various-welfare-schemes-has-been-extended/';
const VALMIKI = 'https://kmvstdcl.karnataka.gov.in/17/prerana-%28micro-credit-finance%29-scheme/kn';
const VALMIKI_ELIGIBILITY = 'https://kmvstdcl.karnataka.gov.in/19/general-eligibility-requirements-for-availing-the-facility/kn';
const VALMIKI_CALL_NEWS = 'https://suddione.com/applications-invited-for-various-schemes-of-the-karnataka-valmiki-development-corporation-last-date-is-october-17/';

const woman = t('You are a woman', 'ನೀವು ಮಹಿಳೆ', 'आप महिला हैं');
const womanFail = t('Only for women\'s self-help groups.', 'ಮಹಿಳಾ ಸ್ವಸಹಾಯ ಸಂಘಗಳಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ महिला स्वयं सहायता समूहों के लिए।');
const inGroup = t(
  'You are in a registered self-help group of at least 10 women',
  'ನೀವು ಕನಿಷ್ಠ 10 ಮಹಿಳೆಯರ ನೋಂದಾಯಿತ ಸ್ವಸಹಾಯ ಸಂಘದಲ್ಲಿದ್ದೀರಿ',
  'आप कम से कम 10 महिलाओं के पंजीकृत स्वयं सहायता समूह में हैं',
);
const inGroupFail = t(
  'The group applies, not one person. Join or form a registered group of at least 10 women first.',
  'ಒಬ್ಬರಲ್ಲ, ಸಂಘ ಅರ್ಜಿ ಸಲ್ಲಿಸುತ್ತದೆ. ಮೊದಲು ಕನಿಷ್ಠ 10 ಮಹಿಳೆಯರ ನೋಂದಾಯಿತ ಸಂಘಕ್ಕೆ ಸೇರಿ ಅಥವಾ ರಚಿಸಿ.',
  'आवेदन समूह करता है, एक व्यक्ति नहीं। पहले कम से कम 10 महिलाओं के पंजीकृत समूह में शामिल हों या बनाएँ।',
);
const benefit = t(
  'For the group: ₹5 lakh, of which ₹2.5 lakh is a subsidy and ₹2.5 lakh a loan at 4% from the corporation (₹25,000 + ₹25,000 per member), repaid in 36 months.',
  'ಸಂಘಕ್ಕೆ: ₹5 ಲಕ್ಷ, ಅದರಲ್ಲಿ ₹2.5 ಲಕ್ಷ ಸಹಾಯಧನ ಮತ್ತು ₹2.5 ಲಕ್ಷ ನಿಗಮದಿಂದ ಶೇ.4ರ ಸಾಲ (ಪ್ರತಿ ಸದಸ್ಯರಿಗೆ ₹25,000 + ₹25,000), 36 ತಿಂಗಳಲ್ಲಿ ಮರುಪಾವತಿ.',
  'समूह के लिए: ₹5 लाख, जिसमें ₹2.5 लाख सब्सिडी और ₹2.5 लाख निगम से 4% ब्याज का कर्ज़ (हर सदस्य को ₹25,000 + ₹25,000), 36 महीने में वापसी।',
);
const documents = [
  t('SHG registration certificate and resolution to apply', 'ಸಂಘದ ನೋಂದಣಿ ಪ್ರಮಾಣಪತ್ರ ಮತ್ತು ಅರ್ಜಿ ಸಲ್ಲಿಸುವ ನಿರ್ಣಯ', 'समूह का पंजीकरण प्रमाणपत्र और आवेदन का प्रस्ताव'),
  t("The group's joint bank account passbook", 'ಸಂಘದ ಜಂಟಿ ಬ್ಯಾಂಕ್ ಖಾತೆಯ ಪಾಸ್‌ಬುಕ್', 'समूह के संयुक्त बैंक खाते की पासबुक'),
  t("Each member's Aadhaar, caste and income certificates", 'ಪ್ರತಿ ಸದಸ್ಯರ ಆಧಾರ್, ಜಾತಿ ಮತ್ತು ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ', 'हर सदस्य का आधार, जाति और आय प्रमाणपत्र'),
];
const howToApply = t(
  'The group applies on Seva Sindhu (or at Grama One, Karnataka One or Bengaluru One) when the yearly call is open. A selection committee chooses the groups.',
  'ವಾರ್ಷಿಕ ಅರ್ಜಿ ಆಹ್ವಾನ ತೆರೆದಿರುವಾಗ ಸಂಘ ಸೇವಾ ಸಿಂಧುವಿನಲ್ಲಿ (ಅಥವಾ ಗ್ರಾಮ ಒನ್, ಕರ್ನಾಟಕ ಒನ್, ಬೆಂಗಳೂರು ಒನ್‌ನಲ್ಲಿ) ಅರ್ಜಿ ಸಲ್ಲಿಸುತ್ತದೆ. ಆಯ್ಕೆ ಸಮಿತಿ ಸಂಘಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡುತ್ತದೆ.',
  'जब सालाना आवेदन खुला हो, समूह सेवा सिंधु पर (या ग्राम वन, कर्नाटक वन, बेंगलुरु वन पर) आवेदन करता है। चयन समिति समूह चुनती है।',
);

export const preranaSc: SchemeData = {
  id: 'prerana-sc',
  name: t('Prerana: SC women\'s groups', 'ಪ್ರೇರಣಾ: ಪ.ಜಾ ಮಹಿಳಾ ಸಂಘಗಳು', 'प्रेरणा: SC महिला समूह'),
  runBy: t(
    'Dr. B.R. Ambedkar Development Corporation and the other SC corporations',
    'ಡಾ. ಬಿ.ಆರ್. ಅಂಬೇಡ್ಕರ್ ಅಭಿವೃದ್ಧಿ ನಿಗಮ ಮತ್ತು ಇತರ ಪ.ಜಾ ನಿಗಮಗಳು',
    'डॉ. बी.आर. अंबेडकर विकास निगम और दूसरे SC निगम',
  ),
  level: 'karnataka',
  benefitType: 'subsidy',
  benefit,
  conditions: [
    {
      id: 'woman',
      label: woman,
      failReason: womanFail,
      source: { url: ADCL, quote: 'ನಗರ ಮತ್ತು ಗ್ರಾಮೀಣ ಪ್ರದೇಶಗಳಲ್ಲಿನ ಪರಿಶಿಷ್ಟ ಜಾತಿ ನಿರುದ್ಯೋಗಿ ಮಹಿಳೆಯರಿಗೆ ಗುಂಪು ಚಟುವಟಿಗಳ ಮೂಲಕ ಉತ್ಪಾದನಾ ಚಟುವಟಿಗಳನ್ನು ಆರಂಭಿಸಿ' },
      all: [{ fact: 'gender', op: 'eq', value: 'female' }],
    },
    {
      id: 'sc',
      label: t('You belong to a Scheduled Caste', 'ನೀವು ಪರಿಶಿಷ್ಟ ಜಾತಿಗೆ ಸೇರಿದವರು', 'आप अनुसूचित जाति से हैं'),
      failReason: t('This version is for Scheduled Caste women.', 'ಈ ಆವೃತ್ತಿ ಪರಿಶಿಷ್ಟ ಜಾತಿ ಮಹಿಳೆಯರಿಗೆ.', 'यह रूप अनुसूचित जाति की महिलाओं के लिए है।'),
      source: { url: ADCL, quote: 'ನಗರ ಮತ್ತು ಗ್ರಾಮೀಣ ಪ್ರದೇಶಗಳಲ್ಲಿನ ಪರಿಶಿಷ್ಟ ಜಾತಿ ನಿರುದ್ಯೋಗಿ ಮಹಿಳೆಯರಿಗೆ ಗುಂಪು ಚಟುವಟಿಗಳ ಮೂಲಕ ಉತ್ಪಾದನಾ ಚಟುವಟಿಗಳನ್ನು ಆರಂಭಿಸಿ' },
      all: [{ fact: 'social_category', op: 'eq', value: 'sc' }],
    },
    {
      id: 'shg',
      label: inGroup,
      failReason: inGroupFail,
      source: { url: ADCL, quote: 'ಮಹಿಳಾ ಸ್ವ-ಸಹಾಯ ಸಂಘವು ನೊಂದಣಿಯಾಗಿರಬೇಕು.' },
      all: [{ fact: 'shg_member', op: 'eq', value: true }],
    },
  ],
  documents,
  howToApply,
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
    { title: 'ADCL: micro-credit (Prerana) scheme (Kannada; amounts on this page are older)', url: ADCL },
    { title: 'ADCL 2026-27 call for applications (poster image): ₹5 lakh per group', url: ADCL_POSTER, date: '2026-10-28' },
    { title: 'Extension to 15 December 2026 (news report, suddione.com, not a government source)', url: ADCL_EXTENSION_NEWS, date: '2026-12-06' },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'SC woman in an SHG: eligible',
      facts: { gender: 'female', social_category: 'sc', shg_member: true },
      expect: 'eligible',
    },
    {
      name: 'SC woman, SHG not asked yet: maybe',
      facts: { gender: 'female', social_category: 'sc' },
      expect: 'maybe',
      because: ['shg'],
    },
    {
      name: 'Man: not eligible',
      facts: { gender: 'male', social_category: 'sc', shg_member: true },
      expect: 'not_eligible',
      because: ['woman'],
    },
  ],
};

const STGROUP =
  'ಕನಿಷ್ಟ 10 ಪರಿಶಿಷ್ಟ ಪಂಗಡದ ಮಹಿಳಾ ಸದಸ್ಯರನ್ನು ಹೊಂದಿರುವ ನೋಂದಾಯಿತ ಸ್ವಸಹಾಯ ಸಂಘಕ್ಕೆ ಪ್ರತಿ ಸದಸ್ಯರಿಗೆ ರೂ.25,000/- ಸಹಾಯಧನ ಮತ್ತು ರೂ.25,000/- ಸಾಲ';
const STINCOME =
  'ಸ್ವ ಸಹಾಯ ಸಂಘದ ಅರ್ಜಿದಾರರ ಕುಟುಂಬದ ವಾರ್ಷಿಕ ವರಮಾನವು ಗ್ರಾಮೀಣ ಪ್ರದೇಶದಲ್ಲಿ ರೂ.1.50 ಲಕ್ಷ ಹಾಗೂ ನಗರ ಪ್ರದೇಶದಲ್ಲಿ ರೂ.2.00 ಲಕ್ಷ ಮಿತಿಯೊಳಗಿರಬೇಕು.';

export const preranaSt: SchemeData = {
  id: 'prerana-st',
  name: t('Prerana: ST women\'s groups', 'ಪ್ರೇರಣಾ: ಪ.ಪಂ ಮಹಿಳಾ ಸಂಘಗಳು', 'प्रेरणा: ST महिला समूह'),
  runBy: t(
    'Karnataka Maharshi Valmiki ST Development Corporation',
    'ಕರ್ನಾಟಕ ಮಹರ್ಷಿ ವಾಲ್ಮೀಕಿ ಪ.ಪಂ ಅಭಿವೃದ್ಧಿ ನಿಗಮ',
    'कर्नाटक महर्षि वाल्मीकि ST विकास निगम',
  ),
  level: 'karnataka',
  benefitType: 'subsidy',
  benefit,
  conditions: [
    {
      id: 'woman',
      label: woman,
      failReason: womanFail,
      source: { url: VALMIKI, quote: STGROUP },
      all: [{ fact: 'gender', op: 'eq', value: 'female' }],
    },
    {
      id: 'st',
      label: t('You belong to a Scheduled Tribe', 'ನೀವು ಪರಿಶಿಷ್ಟ ಪಂಗಡಕ್ಕೆ ಸೇರಿದವರು', 'आप अनुसूचित जनजाति से हैं'),
      failReason: t('This version is for Scheduled Tribe women.', 'ಈ ಆವೃತ್ತಿ ಪರಿಶಿಷ್ಟ ಪಂಗಡದ ಮಹಿಳೆಯರಿಗೆ.', 'यह रूप अनुसूचित जनजाति की महिलाओं के लिए है।'),
      source: { url: VALMIKI, quote: STGROUP },
      all: [{ fact: 'social_category', op: 'eq', value: 'st' }],
    },
    {
      id: 'shg',
      label: inGroup,
      failReason: inGroupFail,
      source: { url: VALMIKI, quote: STGROUP },
      all: [{ fact: 'shg_member', op: 'eq', value: true }],
    },
    {
      id: 'income_rural',
      label: t('Village: family income ₹1.5 lakh a year or less', 'ಹಳ್ಳಿ: ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ₹1.5 ಲಕ್ಷ ಅಥವಾ ಕಡಿಮೆ', 'गाँव: परिवार की सालाना आमदनी ₹1.5 लाख या कम'),
      failReason: t('In villages the family income limit is ₹1.5 lakh a year.', 'ಹಳ್ಳಿಗಳಲ್ಲಿ ಕುಟುಂಬದ ಆದಾಯ ಮಿತಿ ವರ್ಷಕ್ಕೆ ₹1.5 ಲಕ್ಷ.', 'गाँवों में परिवार की आमदनी की सीमा ₹1.5 लाख सालाना है।'),
      source: { url: VALMIKI, quote: STINCOME },
      when: [{ fact: 'area', op: 'eq', value: 'rural' }],
      all: [{ fact: 'family_income', op: 'lte', value: 150_000 }],
    },
    {
      id: 'income_urban',
      label: t('Town: family income ₹2 lakh a year or less', 'ಪಟ್ಟಣ: ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ₹2 ಲಕ್ಷ ಅಥವಾ ಕಡಿಮೆ', 'शहर: परिवार की सालाना आमदनी ₹2 लाख या कम'),
      failReason: t('In towns the family income limit is ₹2 lakh a year.', 'ಪಟ್ಟಣಗಳಲ್ಲಿ ಕುಟುಂಬದ ಆದಾಯ ಮಿತಿ ವರ್ಷಕ್ಕೆ ₹2 ಲಕ್ಷ.', 'शहरों में परिवार की आमदनी की सीमा ₹2 लाख सालाना है।'),
      source: { url: VALMIKI, quote: STINCOME },
      when: [{ fact: 'area', op: 'eq', value: 'urban' }],
      all: [{ fact: 'family_income', op: 'lte', value: 200_000 }],
    },
    {
      id: 'no_govt_job',
      label: t('Nobody in your family has a government job', 'ನಿಮ್ಮ ಕುಟುಂಬದಲ್ಲಿ ಯಾರೂ ಸರ್ಕಾರಿ ನೌಕರಿಯಲ್ಲಿಲ್ಲ', 'आपके परिवार में किसी की सरकारी नौकरी नहीं है'),
      failReason: t(
        'Not for families with a government or semi-government employee.',
        'ಸರ್ಕಾರಿ ಅಥವಾ ಅರೆ ಸರ್ಕಾರಿ ನೌಕರರಿರುವ ಕುಟುಂಬಗಳಿಗೆ ಅಲ್ಲ.',
        'जिन परिवारों में सरकारी या अर्ध-सरकारी कर्मचारी है, उनके लिए नहीं।',
      ),
      source: { url: VALMIKI_ELIGIBILITY, quote: 'ಅರ್ಜಿದಾರರು/ ಕುಟುಂಬದ ಅವಲಂಬಿತ ಯಾವುದೇ ಸದಸ್ಯರು ಸರ್ಕಾರಿ/ಅರೆ ಸರ್ಕಾರಿ ನೌಕರಿಯಲ್ಲಿರಬಾರದು' },
      all: [{ fact: 'govt_employee_family', op: 'eq', value: false }],
    },
  ],
  documents,
  howToApply,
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
    { title: 'Valmiki corporation: Prerana (micro-credit) scheme (Kannada)', url: VALMIKI },
    { title: 'Valmiki corporation: general eligibility (Kannada)', url: VALMIKI_ELIGIBILITY },
    { title: '2026-27 call, last date 17 October 2026 (news report, suddione.com, not a government source)', url: VALMIKI_CALL_NEWS, date: '2026-09-22' },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'ST woman in an SHG in a village, ₹1 lakh income: eligible',
      facts: { gender: 'female', social_category: 'st', shg_member: true, area: 'rural', family_income: 100_000, govt_employee_family: false },
      expect: 'eligible',
    },
    {
      name: 'Not in an SHG: not eligible',
      facts: { gender: 'female', social_category: 'st', shg_member: false, area: 'rural', family_income: 100_000, govt_employee_family: false },
      expect: 'not_eligible',
      because: ['shg'],
    },
  ],
};
