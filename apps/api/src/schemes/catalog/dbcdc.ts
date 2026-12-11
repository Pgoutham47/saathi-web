import type { SchemeData } from '../scheme.schema.js';
import { t } from './text.js';

/** Conditions from the DBCDC scheme page (English) and the 2026-27 newspaper notice (an image; Kannada typed from it). */
const PAGE = 'https://dbcdc.karnataka.gov.in/33/d-devaraj-urs-individual-loan-scheme/en';
const NOTICE = 'https://dbcdc.karnataka.gov.in/uploads/media_to_upload1788240988.jpg';
const EXTENSION = 'https://dbcdc.karnataka.gov.in/uploads/media_to_upload1791005360.jpg';

const CATEGORIES =
  'the applicant must belong to Category-I, Category-IIA, Category-IIIA, or Category-IIIB as identified in Government Order No. SAKA 225 BCA 2000 dated 30.03.2002. (Excluding Vishwakarma and its sub-communities, Uppara and its sub-communities, Ambiga and its sub-communities, Savita and its sub-communities, Madivala and its sub-communities, Nomadic and Semi-Nomadic Tribes, Vokkaliga and its sub-communities, Lingayat and its sub-communities, Maratha and its sub-communities, and Religious Minorities.)';
const INCOME = 'The annual family income shall not exceed: ₹98,000 for rural applicants. ₹1,20,000 for urban applicants.';

export const dbcdc: SchemeData = {
  id: 'dbcdc-self-employment',
  name: t(
    'Devaraj Urs corporation self-employment loan (backward classes)',
    'ದೇವರಾಜ ಅರಸು ನಿಗಮದ ಸ್ವಯಂ ಉದ್ಯೋಗ ಸಾಲ (ಹಿಂದುಳಿದ ವರ್ಗಗಳು)',
    'देवराज अरसु निगम का स्वरोज़गार कर्ज़ (पिछड़े वर्ग)',
  ),
  runBy: t(
    'D. Devaraj Urs Backward Classes Development Corporation (Karnataka)',
    'ಡಿ. ದೇವರಾಜ ಅರಸು ಹಿಂದುಳಿದ ವರ್ಗಗಳ ಅಭಿವೃದ್ಧಿ ನಿಗಮ (ಕರ್ನಾಟಕ)',
    'डी. देवराज अरसु पिछड़ा वर्ग विकास निगम (कर्नाटक)',
  ),
  level: 'karnataka',
  benefitType: 'subsidy',
  benefit: t(
    'A loan of ₹1 lakh to ₹2 lakh straight from the corporation at 4% interest, with a subsidy inside it: ₹20,000 on ₹1 lakh, 15% (up to ₹30,000) on larger loans.',
    'ನಿಗಮದಿಂದ ನೇರವಾಗಿ ₹1 ಲಕ್ಷದಿಂದ ₹2 ಲಕ್ಷದವರೆಗೆ ಶೇ.4ರ ಬಡ್ಡಿಯ ಸಾಲ, ಅದರಲ್ಲೇ ಸಹಾಯಧನ: ₹1 ಲಕ್ಷಕ್ಕೆ ₹20,000, ಹೆಚ್ಚಿನ ಸಾಲಕ್ಕೆ ಶೇ.15 (ಗರಿಷ್ಠ ₹30,000).',
    'निगम से सीधे ₹1 लाख से ₹2 लाख तक का 4% ब्याज वाला कर्ज़, उसी में सब्सिडी: ₹1 लाख पर ₹20,000, बड़े कर्ज़ पर 15% (₹30,000 तक)।',
  ),
  minLoan: 100_000,
  maxLoan: 200_000,
  conditions: [
    {
      id: 'bc_category',
      label: t(
        'You are backward class Category 1, 2A, 3A or 3B',
        'ನೀವು ಹಿಂದುಳಿದ ವರ್ಗದ ಪ್ರವರ್ಗ-1, 2ಎ, 3ಎ ಅಥವಾ 3ಬಿ',
        'आप पिछड़ा वर्ग प्रवर्ग-1, 2ए, 3ए या 3बी से हैं',
      ),
      failReason: t(
        'Only for backward-class Categories 1, 2A, 3A and 3B. Category 2B is served by the Minorities Development Corporation.',
        'ಹಿಂದುಳಿದ ವರ್ಗಗಳ ಪ್ರವರ್ಗ-1, 2ಎ, 3ಎ ಮತ್ತು 3ಬಿಗೆ ಮಾತ್ರ. ಪ್ರವರ್ಗ-2ಬಿಗೆ ಅಲ್ಪಸಂಖ್ಯಾತರ ಅಭಿವೃದ್ಧಿ ನಿಗಮ ಸೇವೆ ನೀಡುತ್ತದೆ.',
        'सिर्फ़ पिछड़ा वर्ग प्रवर्ग-1, 2ए, 3ए और 3बी के लिए। प्रवर्ग-2बी के लिए अल्पसंख्यक विकास निगम है।',
      ),
      source: { url: PAGE, quote: CATEGORIES },
      all: [
        { fact: 'social_category', op: 'eq', value: 'obc' },
        { fact: 'bc_category', op: 'in', value: ['cat_1', 'cat_2a', 'cat_3a', 'cat_3b'] },
      ],
    },
    {
      id: 'not_own_corporation',
      label: t(
        'Your community does not have its own corporation',
        'ನಿಮ್ಮ ಸಮುದಾಯಕ್ಕೆ ಪ್ರತ್ಯೇಕ ನಿಗಮವಿಲ್ಲ',
        'आपके समुदाय का अपना अलग निगम नहीं है',
      ),
      failReason: t(
        'Your community is served by its own development corporation (for example Vishwakarma, Uppara, Vokkaliga, Lingayat). Apply there instead.',
        'ನಿಮ್ಮ ಸಮುದಾಯಕ್ಕೆ ಅದರದೇ ಅಭಿವೃದ್ಧಿ ನಿಗಮವಿದೆ (ಉದಾ: ವಿಶ್ವಕರ್ಮ, ಉಪ್ಪಾರ, ಒಕ್ಕಲಿಗ, ಲಿಂಗಾಯತ). ಅಲ್ಲಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.',
        'आपके समुदाय का अपना विकास निगम है (जैसे विश्वकर्मा, उप्पार, वोक्कलिगा, लिंगायत)। वहाँ आवेदन करें।',
      ),
      source: {
        url: NOTICE,
        quote:
          'ಈ ಮೇಲ್ಕಂಡ ಎಲ್ಲಾ ಯೋಜನೆಗಳು ವಿಶ್ವಕರ್ಮ, ಉಪ್ಪಾರ, ಅಂಬಿಗ, ಸವಿತಾ, ಮಡಿವಾಳ, ಅಲೆಮಾರಿ ಮತ್ತು ಅರೆ ಅಲೆಮಾರಿ ಸಮುದಾಯ, ಒಕ್ಕಲಿಗ, ಲಿಂಗಾಯತ, ಕಾಡುಗೊಲ್ಲ, ಮರಾಠ, ತಿಗಳ, ಗಾಣಿಗ, ಕುಂಬಾರ, ಹಡಪದ ಕೊಡವ ಮತ್ತು ಈಡಿಗ ಇದರ ಉಪ ಸಮುದಾಯಗಳು ಹೊರತುಪಡಿಸಿ ಹಿಂದುಳಿದ ವರ್ಗಗಳ ಪ್ರವರ್ಗ-1, 2ಎ, 3ಎ ಮತ್ತು 3ಬಿ ನಲ್ಲಿ ಉಳಿದ ಸಮುದಾಯಗಳಿಗೆ ಅನ್ವಯವಾಗುತ್ತದೆ.',
      },
      when: [{ fact: 'social_category', op: 'eq', value: 'obc' }],
      all: [{ fact: 'bc_own_corporation', op: 'eq', value: false }],
    },
    {
      id: 'not_minority',
      label: t('You are not from a religious minority', 'ನೀವು ಧಾರ್ಮಿಕ ಅಲ್ಪಸಂಖ್ಯಾತರಲ್ಲ', 'आप धार्मिक अल्पसंख्यक नहीं हैं'),
      failReason: t(
        'Religious minorities are served by the Minorities Development Corporation.',
        'ಧಾರ್ಮಿಕ ಅಲ್ಪಸಂಖ್ಯಾತರಿಗೆ ಅಲ್ಪಸಂಖ್ಯಾತರ ಅಭಿವೃದ್ಧಿ ನಿಗಮ ಸೇವೆ ನೀಡುತ್ತದೆ.',
        'धार्मिक अल्पसंख्यकों के लिए अल्पसंख्यक विकास निगम है।',
      ),
      source: { url: PAGE, quote: CATEGORIES },
      all: [{ fact: 'is_minority', op: 'eq', value: false }],
    },
    {
      id: 'karnataka',
      label: t('You live in Karnataka', 'ನೀವು ಕರ್ನಾಟಕದಲ್ಲಿ ವಾಸಿಸುತ್ತೀರಿ', 'आप कर्नाटक में रहते हैं'),
      failReason: t('Only for permanent residents of Karnataka.', 'ಕರ್ನಾಟಕದ ಖಾಯಂ ನಿವಾಸಿಗಳಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ कर्नाटक के स्थायी निवासियों के लिए।'),
      source: { url: PAGE, quote: 'The applicant must be a permanent resident of Karnataka State.' },
      all: [{ fact: 'district', op: 'neq', value: 'outside_karnataka' }],
    },
    {
      id: 'age_18_55',
      label: t('You are between 18 and 55', 'ನಿಮಗೆ 18 ರಿಂದ 55 ವರ್ಷ', 'आपकी उम्र 18 से 55 साल है'),
      failReason: t('Only for ages 18 to 55.', '18 ರಿಂದ 55 ವರ್ಷದವರಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ 18 से 55 साल की उम्र के लिए।'),
      source: { url: NOTICE, quote: 'ಅರ್ಜಿದಾರರ ವಯಸ್ಸು 18 ರಿಂದ 55 ವರ್ಷಗಳ ಮಿತಿಯಲ್ಲಿರಬೇಕು' },
      all: [
        { fact: 'age', op: 'gte', value: 18 },
        { fact: 'age', op: 'lte', value: 55 },
      ],
    },
    {
      id: 'income_rural',
      label: t('Village: family income ₹98,000 a year or less', 'ಹಳ್ಳಿ: ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ₹98,000 ಅಥವಾ ಕಡಿಮೆ', 'गाँव: परिवार की सालाना आमदनी ₹98,000 या कम'),
      failReason: t('In villages the family income limit is ₹98,000 a year.', 'ಹಳ್ಳಿಗಳಲ್ಲಿ ಕುಟುಂಬದ ಆದಾಯ ಮಿತಿ ವರ್ಷಕ್ಕೆ ₹98,000.', 'गाँवों में परिवार की आमदनी की सीमा ₹98,000 सालाना है।'),
      source: { url: PAGE, quote: INCOME },
      when: [{ fact: 'area', op: 'eq', value: 'rural' }],
      all: [{ fact: 'family_income', op: 'lte', value: 98_000 }],
    },
    {
      id: 'income_urban',
      label: t('Town: family income ₹1.2 lakh a year or less', 'ಪಟ್ಟಣ: ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ₹1.2 ಲಕ್ಷ ಅಥವಾ ಕಡಿಮೆ', 'शहर: परिवार की सालाना आमदनी ₹1.2 लाख या कम'),
      failReason: t('In towns the family income limit is ₹1.2 lakh a year.', 'ಪಟ್ಟಣಗಳಲ್ಲಿ ಕುಟುಂಬದ ಆದಾಯ ಮಿತಿ ವರ್ಷಕ್ಕೆ ₹1.2 ಲಕ್ಷ.', 'शहरों में परिवार की आमदनी की सीमा ₹1.2 लाख सालाना है।'),
      source: { url: PAGE, quote: INCOME },
      when: [{ fact: 'area', op: 'eq', value: 'urban' }],
      all: [{ fact: 'family_income', op: 'lte', value: 120_000 }],
    },
    {
      id: 'first_benefit',
      label: t(
        'Your family has not had help from this corporation before',
        'ನಿಮ್ಮ ಕುಟುಂಬ ಈ ಹಿಂದೆ ಈ ನಿಗಮದಿಂದ ಸೌಲಭ್ಯ ಪಡೆದಿಲ್ಲ',
        'आपके परिवार को पहले इस निगम से मदद नहीं मिली',
      ),
      failReason: t(
        'Only one member of a family can get help, and only once.',
        'ಕುಟುಂಬದ ಒಬ್ಬರಿಗೆ ಮಾತ್ರ, ಒಂದೇ ಬಾರಿ ಸೌಲಭ್ಯ.',
        'परिवार में एक ही व्यक्ति को, एक ही बार मदद मिलती है।',
      ),
      source: {
        url: PAGE,
        quote: "The applicant must not have previously availed benefits under any of the Corporation's schemes.",
      },
      all: [{ fact: 'corporation_benefit_before', op: 'eq', value: 'no' }],
    },
  ],
  documents: [
    t('Aadhaar, linked to an active bank account', 'ಚಾಲ್ತಿ ಬ್ಯಾಂಕ್ ಖಾತೆಗೆ ಜೋಡಿಸಿದ ಆಧಾರ್', 'चालू बैंक खाते से जुड़ा आधार'),
    t('Caste and income certificates', 'ಜಾತಿ ಮತ್ತು ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ', 'जाति और आय प्रमाणपत्र'),
    t('Bank passbook (the name must match Aadhaar and the certificates)', 'ಬ್ಯಾಂಕ್ ಪಾಸ್‌ಬುಕ್ (ಹೆಸರು ಆಧಾರ್ ಮತ್ತು ಪ್ರಮಾಣಪತ್ರಗಳಿಗೆ ಹೊಂದಬೇಕು)', 'बैंक पासबुक (नाम आधार और प्रमाणपत्रों से मिलना चाहिए)'),
  ],
  howToApply: t(
    'Apply on Seva Sindhu (or at Grama One, Karnataka One or Bengaluru One) when the yearly call is open. A committee in each constituency chooses the beneficiaries. You need training or experience in the work. If you applied in 2024-25 or 2025-26 and were not chosen, you need not apply again. Help: 080-22374832.',
    'ವಾರ್ಷಿಕ ಅರ್ಜಿ ಆಹ್ವಾನ ತೆರೆದಿರುವಾಗ ಸೇವಾ ಸಿಂಧುವಿನಲ್ಲಿ (ಅಥವಾ ಗ್ರಾಮ ಒನ್, ಕರ್ನಾಟಕ ಒನ್, ಬೆಂಗಳೂರು ಒನ್‌ನಲ್ಲಿ) ಅರ್ಜಿ ಸಲ್ಲಿಸಿ. ಪ್ರತಿ ಕ್ಷೇತ್ರದ ಸಮಿತಿ ಫಲಾನುಭವಿಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡುತ್ತದೆ. ಕೆಲಸದಲ್ಲಿ ತರಬೇತಿ ಅಥವಾ ಅನುಭವ ಬೇಕು. 2024-25 ಅಥವಾ 2025-26ರಲ್ಲಿ ಅರ್ಜಿ ಹಾಕಿ ಆಯ್ಕೆಯಾಗದಿದ್ದರೆ ಮತ್ತೆ ಹಾಕಬೇಕಿಲ್ಲ. ಸಹಾಯ: 080-22374832.',
    'जब सालाना आवेदन खुला हो, सेवा सिंधु पर (या ग्राम वन, कर्नाटक वन, बेंगलुरु वन पर) आवेदन करें। हर विधानसभा क्षेत्र की समिति लाभार्थी चुनती है। काम में प्रशिक्षण या अनुभव चाहिए। अगर 2024-25 या 2025-26 में आवेदन किया था और चयन नहीं हुआ, तो फिर से ज़रूरी नहीं। मदद: 080-22374832।',
  ),
  applyUrl: 'https://sevasindhu.karnataka.gov.in/',
  window: {
    kind: 'periodic',
    opens: '2026-09-01',
    closes: '2026-10-15',
    note: t(
      'The 2026-27 call ran from 1 September to 15 October 2026 and is closed. The next call usually comes around August–September and is announced in newspapers.',
      '2026-27ರ ಅರ್ಜಿ ಆಹ್ವಾನ 1 ಸೆಪ್ಟೆಂಬರ್‌ನಿಂದ 15 ಅಕ್ಟೋಬರ್ 2026ರವರೆಗೆ ಇತ್ತು, ಈಗ ಮುಚ್ಚಿದೆ. ಮುಂದಿನ ಆಹ್ವಾನ ಸಾಮಾನ್ಯವಾಗಿ ಆಗಸ್ಟ್–ಸೆಪ್ಟೆಂಬರ್‌ನಲ್ಲಿ ಪತ್ರಿಕೆಗಳಲ್ಲಿ ಪ್ರಕಟವಾಗುತ್ತದೆ.',
      '2026-27 का आवेदन 1 सितंबर से 15 अक्टूबर 2026 तक था और बंद हो गया। अगला आवेदन आमतौर पर अगस्त–सितंबर में अख़बारों में आता है।',
    ),
  },
  sources: [
    { title: 'DBCDC: D. Devaraj Urs individual loan scheme', url: PAGE },
    { title: 'DBCDC 2026-27 call, Vijayavani 1 September 2026 (newspaper notice image)', url: NOTICE, date: '2026-09-01' },
    { title: 'DBCDC extension to 15 October 2026 (newspaper notice image)', url: EXTENSION, date: '2026-09-30' },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'Category 2A woman in a town, ₹1 lakh income: eligible',
      facts: {
        social_category: 'obc', bc_category: 'cat_2a', bc_own_corporation: false, is_minority: false, district: 'dharwad',
        area: 'urban', age: 30, family_income: 100_000, corporation_benefit_before: 'no',
      },
      expect: 'eligible',
    },
    {
      name: 'OBC, category not asked yet: maybe',
      facts: { social_category: 'obc', is_minority: false, district: 'dharwad', area: 'urban', age: 30, family_income: 100_000, corporation_benefit_before: 'no' },
      expect: 'maybe',
      because: ['bc_category', 'not_own_corporation'],
    },
    {
      name: 'Category 2B: not eligible',
      facts: {
        social_category: 'obc', bc_category: 'cat_2b', bc_own_corporation: false, is_minority: true, district: 'dharwad',
        area: 'urban', age: 30, family_income: 100_000, corporation_benefit_before: 'no',
      },
      expect: 'not_eligible',
      because: ['bc_category', 'not_minority'],
    },
    {
      name: 'Vokkaliga (own corporation): not eligible',
      facts: {
        social_category: 'obc', bc_category: 'cat_3a', bc_own_corporation: true, is_minority: false, district: 'mandya',
        area: 'rural', age: 30, family_income: 90_000, corporation_benefit_before: 'no',
      },
      expect: 'not_eligible',
      because: ['not_own_corporation'],
    },
    {
      name: 'Village income ₹1.1 lakh: not eligible',
      facts: {
        social_category: 'obc', bc_category: 'cat_1', bc_own_corporation: false, is_minority: false, district: 'mandya',
        area: 'rural', age: 30, family_income: 110_000, corporation_benefit_before: 'no',
      },
      expect: 'not_eligible',
      because: ['income_rural'],
    },
  ],
};
