import type { SchemeData } from '../scheme.schema.js';
import { t } from './text.js';

/** Conditions from the Valmiki corporation's general eligibility page and self-employment page (Kannada). */
const ELIGIBILITY = 'https://kmvstdcl.karnataka.gov.in/19/general-eligibility-requirements-for-availing-the-facility/kn';
const SCHEMES = 'https://kmvstdcl.karnataka.gov.in/16/self-employment-program/kn';
const CALL_NEWS = 'https://suddione.com/applications-invited-for-various-schemes-of-the-karnataka-valmiki-development-corporation-last-date-is-october-17/';

const income =
  'ಅರ್ಜಿದಾರರ ಕುಟುಂಬದ ವಾರ್ಷಿಕ ವರಮಾನವು ಗ್ರಾಮೀಣ ಪ್ರದೇಶದಲ್ಲಿ ರೂ. 1,50,000/- ಹಾಗೂ ನಗರ ಪ್ರದೇಶದಲ್ಲಿ ರೂ.2,00,000/- ಮಿತಿಯೊಳಗಿರಬೇಕು.';

export const kmvstdc: SchemeData = {
  id: 'kmvstdc-self-employment',
  name: t(
    'Valmiki corporation self-employment schemes (ST)',
    'ವಾಲ್ಮೀಕಿ ನಿಗಮದ ಸ್ವಯಂ ಉದ್ಯೋಗ ಯೋಜನೆಗಳು (ಪ.ಪಂ)',
    'वाल्मीकि निगम की स्वरोज़गार योजनाएँ (ST)',
  ),
  runBy: t(
    'Karnataka Maharshi Valmiki Scheduled Tribes Development Corporation (ST Welfare Department)',
    'ಕರ್ನಾಟಕ ಮಹರ್ಷಿ ವಾಲ್ಮೀಕಿ ಪರಿಶಿಷ್ಟ ಪಂಗಡಗಳ ಅಭಿವೃದ್ಧಿ ನಿಗಮ (ಪರಿಶಿಷ್ಟ ಪಂಗಡಗಳ ಕಲ್ಯಾಣ ಇಲಾಖೆ)',
    'कर्नाटक महर्षि वाल्मीकि अनुसूचित जनजाति विकास निगम (अनुसूचित जनजाति कल्याण विभाग)',
  ),
  level: 'karnataka',
  benefitType: 'subsidy',
  benefit: t(
    'Direct loan: a ₹1 lakh unit (dairy, vegetable or fish sale, sheep rearing, a shop or cart), half subsidy and half loan at 4%. Or, with a bank loan: a subsidy of 70% of the unit cost, up to ₹2 lakh. Vehicles are under Swavalambi Sarathi.',
    'ನೇರ ಸಾಲ: ₹1 ಲಕ್ಷದ ಘಟಕ (ಹೈನುಗಾರಿಕೆ, ತರಕಾರಿ ಅಥವಾ ಮೀನು ಮಾರಾಟ, ಕುರಿ ಸಾಕಣೆ, ಅಂಗಡಿ ಅಥವಾ ತಳ್ಳುಗಾಡಿ), ಅರ್ಧ ಸಹಾಯಧನ ಮತ್ತು ಅರ್ಧ ಶೇ.4ರ ಸಾಲ. ಅಥವಾ, ಬ್ಯಾಂಕ್ ಸಾಲದೊಂದಿಗೆ: ಘಟಕ ವೆಚ್ಚದ ಶೇ.70 ಸಹಾಯಧನ, ಗರಿಷ್ಠ ₹2 ಲಕ್ಷ. ವಾಹನಗಳು ಸ್ವಾವಲಂಬಿ ಸಾರಥಿಯಡಿ.',
    'सीधा कर्ज़: ₹1 लाख की इकाई (डेयरी, सब्ज़ी या मछली बिक्री, भेड़ पालन, दुकान या ठेला), आधी सब्सिडी और आधा 4% ब्याज का कर्ज़। या, बैंक कर्ज़ के साथ: इकाई लागत की 70% सब्सिडी, ₹2 लाख तक। गाड़ियाँ स्वावलंबी सारथी में हैं।',
  ),
  conditions: [
    {
      id: 'st',
      label: t('You belong to a Scheduled Tribe', 'ನೀವು ಪರಿಶಿಷ್ಟ ಪಂಗಡಕ್ಕೆ ಸೇರಿದವರು', 'आप अनुसूचित जनजाति से हैं'),
      failReason: t('Only for Scheduled Tribes.', 'ಪರಿಶಿಷ್ಟ ಪಂಗಡದವರಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ अनुसूचित जनजाति के लिए।'),
      source: { url: ELIGIBILITY, quote: 'ಅರ್ಜಿದಾರರು ಪರಿಶಿಷ್ಟ ಪಂಗಡಕ್ಕೆ ಸೇರಿದವರಾಗಿರಬೇಕು.' },
      all: [{ fact: 'social_category', op: 'eq', value: 'st' }],
    },
    {
      id: 'karnataka',
      label: t('You live in Karnataka', 'ನೀವು ಕರ್ನಾಟಕದಲ್ಲಿ ವಾಸಿಸುತ್ತೀರಿ', 'आप कर्नाटक में रहते हैं'),
      failReason: t('Only for residents of Karnataka.', 'ಕರ್ನಾಟಕದ ನಿವಾಸಿಗಳಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ कर्नाटक के निवासियों के लिए।'),
      source: { url: ELIGIBILITY, quote: 'ಕರ್ನಾಟಕ ರಾಜ್ಯದ ನಿವಾಸಿಯಾಗಿರಬೇಕು.' },
      all: [{ fact: 'district', op: 'neq', value: 'outside_karnataka' }],
    },
    {
      id: 'age_21_60',
      label: t('You are between 21 and 60', 'ನಿಮಗೆ 21 ರಿಂದ 60 ವರ್ಷ', 'आपकी उम्र 21 से 60 साल है'),
      failReason: t(
        'Only for ages 21 to 60 (the bank-linked scheme allows up to 56).',
        '21 ರಿಂದ 60 ವರ್ಷದವರಿಗೆ ಮಾತ್ರ (ಬ್ಯಾಂಕ್ ಸಹಯೋಗದ ಯೋಜನೆಗೆ 56ರವರೆಗೆ).',
        'सिर्फ़ 21 से 60 साल की उम्र के लिए (बैंक वाली योजना में 56 तक)।',
      ),
      source: { url: ELIGIBILITY, quote: 'ಸ್ವಯಂ ಉದ್ಯೋಗ- ನೇರ ಸಾಲ ಯೋಜನೆಯಡಿ ಅರ್ಜಿದಾರರ ವಯೋಮಿತಿ ಕನಿಷ್ಠ 21 ರಿಂದ ಗರಿಷ್ಟ 60 ವರ್ಷಗಳ ವಯೋಮಾನದವರಾಗಿರಬೇಕು.' },
      all: [
        { fact: 'age', op: 'gte', value: 21 },
        { fact: 'age', op: 'lte', value: 60 },
      ],
    },
    {
      id: 'income_rural',
      label: t('Village: family income ₹1.5 lakh a year or less', 'ಹಳ್ಳಿ: ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ₹1.5 ಲಕ್ಷ ಅಥವಾ ಕಡಿಮೆ', 'गाँव: परिवार की सालाना आमदनी ₹1.5 लाख या कम'),
      failReason: t('In villages the family income limit is ₹1.5 lakh a year.', 'ಹಳ್ಳಿಗಳಲ್ಲಿ ಕುಟುಂಬದ ಆದಾಯ ಮಿತಿ ವರ್ಷಕ್ಕೆ ₹1.5 ಲಕ್ಷ.', 'गाँवों में परिवार की आमदनी की सीमा ₹1.5 लाख सालाना है।'),
      source: { url: ELIGIBILITY, quote: income },
      when: [{ fact: 'area', op: 'eq', value: 'rural' }],
      all: [{ fact: 'family_income', op: 'lte', value: 150_000 }],
    },
    {
      id: 'income_urban',
      label: t('Town: family income ₹2 lakh a year or less', 'ಪಟ್ಟಣ: ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ₹2 ಲಕ್ಷ ಅಥವಾ ಕಡಿಮೆ', 'शहर: परिवार की सालाना आमदनी ₹2 लाख या कम'),
      failReason: t('In towns the family income limit is ₹2 lakh a year.', 'ಪಟ್ಟಣಗಳಲ್ಲಿ ಕುಟುಂಬದ ಆದಾಯ ಮಿತಿ ವರ್ಷಕ್ಕೆ ₹2 ಲಕ್ಷ.', 'शहरों में परिवार की आमदनी की सीमा ₹2 लाख सालाना है।'),
      source: { url: ELIGIBILITY, quote: income },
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
      source: { url: ELIGIBILITY, quote: 'ಅರ್ಜಿದಾರರು/ ಕುಟುಂಬದ ಅವಲಂಬಿತ ಯಾವುದೇ ಸದಸ್ಯರು ಸರ್ಕಾರಿ/ಅರೆ ಸರ್ಕಾರಿ ನೌಕರಿಯಲ್ಲಿರಬಾರದು' },
      all: [{ fact: 'govt_employee_family', op: 'eq', value: false }],
    },
    {
      id: 'first_benefit',
      label: t(
        'Your family has not had help from this corporation before',
        'ನಿಮ್ಮ ಕುಟುಂಬ ಈ ಹಿಂದೆ ಈ ನಿಗಮದಿಂದ ಸೌಲಭ್ಯ ಪಡೆದಿಲ್ಲ',
        'आपके परिवार को पहले इस निगम से मदद नहीं मिली',
      ),
      failReason: t(
        'Families that already got a benefit from the Valmiki corporation cannot get another.',
        'ವಾಲ್ಮೀಕಿ ನಿಗಮದಿಂದ ಈಗಾಗಲೇ ಸೌಲಭ್ಯ ಪಡೆದ ಕುಟುಂಬಗಳಿಗೆ ಮತ್ತೆ ಸಿಗುವುದಿಲ್ಲ.',
        'जिन परिवारों को वाल्मीकि निगम से पहले लाभ मिल चुका है, उन्हें दोबारा नहीं मिलता।',
      ),
      source: {
        url: ELIGIBILITY,
        quote: 'ಅರ್ಜಿದಾರರು/ ಕುಟುಂಬದ ಅವಲಂಬಿತ ಯಾವುದೇ ಸದಸ್ಯರು ಈ ಹಿಂದೆ ನಿಗಮದಿಂದ ಸೌಲಭ್ಯ ಪಡೆದಿದ್ದಲ್ಲಿ, ಅಂತಹ ಫಲಾನುಭವಿಗಳು ಅರ್ಹರಿರುವುದಿಲ್ಲ.',
      },
      all: [{ fact: 'corporation_benefit_before', op: 'eq', value: 'no' }],
    },
  ],
  documents: [
    t('Aadhaar, linked to your mobile and an active bank account', 'ಮೊಬೈಲ್ ಮತ್ತು ಚಾಲ್ತಿ ಬ್ಯಾಂಕ್ ಖಾತೆಗೆ ಜೋಡಿಸಿದ ಆಧಾರ್', 'मोबाइल और चालू बैंक खाते से जुड़ा आधार'),
    t('Caste and income certificates (RD number)', 'ಜಾತಿ ಮತ್ತು ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ (ಆರ್‌ಡಿ ಸಂಖ್ಯೆ)', 'जाति और आय प्रमाणपत्र (आरडी नंबर)'),
    t('Bank passbook', 'ಬ್ಯಾಂಕ್ ಪಾಸ್‌ಬುಕ್', 'बैंक पासबुक'),
    t('Proof that you have space to set up the unit', 'ಘಟಕ ಸ್ಥಾಪಿಸಲು ಸ್ಥಳಾವಕಾಶವಿರುವ ಪುರಾವೆ', 'इकाई लगाने के लिए जगह होने का सबूत'),
  ],
  howToApply: t(
    'Apply on Seva Sindhu (or at Grama One, Karnataka One or Bengaluru One) when the yearly call is open. A selection committee chooses the beneficiaries; the bank-linked subsidy is paid only if a bank sanctions the loan.',
    'ವಾರ್ಷಿಕ ಅರ್ಜಿ ಆಹ್ವಾನ ತೆರೆದಿರುವಾಗ ಸೇವಾ ಸಿಂಧುವಿನಲ್ಲಿ (ಅಥವಾ ಗ್ರಾಮ ಒನ್, ಕರ್ನಾಟಕ ಒನ್, ಬೆಂಗಳೂರು ಒನ್‌ನಲ್ಲಿ) ಅರ್ಜಿ ಸಲ್ಲಿಸಿ. ಆಯ್ಕೆ ಸಮಿತಿ ಫಲಾನುಭವಿಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡುತ್ತದೆ; ಬ್ಯಾಂಕ್ ಸಾಲ ಮಂಜೂರಾದರೆ ಮಾತ್ರ ಸಹಾಯಧನ.',
    'जब सालाना आवेदन खुला हो, सेवा सिंधु पर (या ग्राम वन, कर्नाटक वन, बेंगलुरु वन पर) आवेदन करें। चयन समिति लाभार्थी चुनती है; बैंक वाली सब्सिडी तभी मिलती है जब बैंक कर्ज़ मंज़ूर करे।',
  ),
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
    { title: 'Valmiki corporation: general eligibility (Kannada)', url: ELIGIBILITY },
    { title: 'Valmiki corporation: self-employment programmes (Kannada)', url: SCHEMES },
    { title: '2026-27 call, last date 17 October 2026 (news report, suddione.com, not a government source)', url: CALL_NEWS, date: '2026-09-22' },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'ST man in a village, ₹1.2 lakh income, first time: eligible',
      facts: { social_category: 'st', district: 'raichur', area: 'rural', age: 30, family_income: 120_000, govt_employee_family: false, corporation_benefit_before: 'no' },
      expect: 'eligible',
    },
    {
      name: 'Family already helped by the corporation: not eligible',
      facts: { social_category: 'st', district: 'raichur', area: 'rural', age: 30, family_income: 120_000, govt_employee_family: false, corporation_benefit_before: 'over_5y' },
      expect: 'not_eligible',
      because: ['first_benefit'],
    },
    {
      name: 'Government employee in the family: not eligible',
      facts: { social_category: 'st', district: 'raichur', area: 'urban', age: 30, family_income: 120_000, govt_employee_family: true, corporation_benefit_before: 'no' },
      expect: 'not_eligible',
      because: ['no_govt_job'],
    },
    {
      name: 'Past help not asked yet: maybe',
      facts: { social_category: 'st', district: 'raichur', area: 'rural', age: 30, family_income: 120_000, govt_employee_family: false },
      expect: 'maybe',
      because: ['first_benefit'],
    },
  ],
};
