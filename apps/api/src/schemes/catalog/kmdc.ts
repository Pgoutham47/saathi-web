import type { SchemeData } from '../scheme.schema.js';
import { t } from './text.js';

/**
 * KMDC's Shramashakthi and Vrutti Protsaha (which replaced its bank-linked self-employment scheme in 2025-26).
 * Both have the same eligibility text on the KMDC online portal (its scheme list API serves the text).
 */
const PORTAL = 'https://kmdconline.karnataka.gov.in/Portal/home';
const SHRAMASHAKTHI = 'https://kmdc.karnataka.gov.in/22/shrama-shakthi/en';

export const kmdc: SchemeData = {
  id: 'kmdc-self-employment',
  name: t(
    'Minorities corporation: Shramashakthi and Vrutti Protsaha',
    'ಅಲ್ಪಸಂಖ್ಯಾತರ ನಿಗಮ: ಶ್ರಮಶಕ್ತಿ ಮತ್ತು ವೃತ್ತಿ ಪ್ರೋತ್ಸಾಹ',
    'अल्पसंख्यक निगम: श्रमशक्ति और वृत्ति प्रोत्साहन',
  ),
  runBy: t(
    'Karnataka Minorities Development Corporation (Minority Welfare Department)',
    'ಕರ್ನಾಟಕ ಅಲ್ಪಸಂಖ್ಯಾತರ ಅಭಿವೃದ್ಧಿ ನಿಗಮ (ಅಲ್ಪಸಂಖ್ಯಾತರ ಕಲ್ಯಾಣ ಇಲಾಖೆ)',
    'कर्नाटक अल्पसंख्यक विकास निगम (अल्पसंख्यक कल्याण विभाग)',
  ),
  level: 'karnataka',
  benefitType: 'subsidy',
  benefit: t(
    'Shramashakthi: ₹50,000 at 4% for artisans and small businesses, half of it a subsidy. Vrutti Protsaha: ₹1 lakh, half loan and half subsidy.',
    'ಶ್ರಮಶಕ್ತಿ: ಕುಶಲಕರ್ಮಿಗಳು ಮತ್ತು ಸಣ್ಣ ವ್ಯಾಪಾರಕ್ಕೆ ಶೇ.4ರಲ್ಲಿ ₹50,000, ಅದರಲ್ಲಿ ಅರ್ಧ ಸಹಾಯಧನ. ವೃತ್ತಿ ಪ್ರೋತ್ಸಾಹ: ₹1 ಲಕ್ಷ, ಅರ್ಧ ಸಾಲ ಮತ್ತು ಅರ್ಧ ಸಹಾಯಧನ.',
    'श्रमशक्ति: कारीगरों और छोटे कारोबार के लिए 4% पर ₹50,000, जिसमें आधा सब्सिडी। वृत्ति प्रोत्साहन: ₹1 लाख, आधा कर्ज़ और आधा सब्सिडी।',
  ),
  maxLoan: 100_000,
  conditions: [
    {
      id: 'minority',
      label: t('You belong to a religious minority', 'ನೀವು ಧಾರ್ಮಿಕ ಅಲ್ಪಸಂಖ್ಯಾತರು', 'आप धार्मिक अल्पसंख्यक हैं'),
      failReason: t('Only for religious minorities.', 'ಧಾರ್ಮಿಕ ಅಲ್ಪಸಂಖ್ಯಾತರಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ धार्मिक अल्पसंख्यकों के लिए।'),
      source: { url: PORTAL, quote: 'Applicant should belong to religious minorities community as defined in the Government Order.' },
      all: [{ fact: 'is_minority', op: 'eq', value: true }],
    },
    {
      id: 'not_christian',
      label: t(
        'You are Muslim, Buddhist, Jain, Sikh or Parsi',
        'ನೀವು ಮುಸ್ಲಿಂ, ಬೌದ್ಧ, ಜೈನ, ಸಿಖ್ ಅಥವಾ ಪಾರ್ಸಿ',
        'आप मुस्लिम, बौद्ध, जैन, सिख या पारसी हैं',
      ),
      failReason: t(
        'Christians are now served by the Karnataka Christian Community Development Corporation, not KMDC.',
        'ಕ್ರೈಸ್ತರಿಗೆ ಈಗ ಕರ್ನಾಟಕ ಕ್ರೈಸ್ತ ಸಮುದಾಯ ಅಭಿವೃದ್ಧಿ ನಿಗಮ ಸೇವೆ ನೀಡುತ್ತದೆ, ಈ ನಿಗಮವಲ್ಲ.',
        'ईसाइयों के लिए अब कर्नाटक ईसाई समुदाय विकास निगम है, यह निगम नहीं।',
      ),
      source: { url: PORTAL, quote: 'RELIGIOUS MINORITIES IN KARNATAKA: Muslims, Buddhists, Jains, Sikhs, Parsis' },
      when: [{ fact: 'is_minority', op: 'eq', value: true }],
      all: [{ fact: 'minority_religion', op: 'in', value: ['muslim', 'buddhist', 'jain', 'sikh', 'parsi'] }],
    },
    {
      id: 'karnataka',
      label: t('You live in Karnataka', 'ನೀವು ಕರ್ನಾಟಕದಲ್ಲಿ ವಾಸಿಸುತ್ತೀರಿ', 'आप कर्नाटक में रहते हैं'),
      failReason: t('Only for permanent residents of Karnataka.', 'ಕರ್ನಾಟಕದ ಖಾಯಂ ನಿವಾಸಿಗಳಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ कर्नाटक के स्थायी निवासियों के लिए।'),
      source: { url: PORTAL, quote: 'Applicant should be permanent resident of Karnataka.' },
      all: [{ fact: 'district', op: 'neq', value: 'outside_karnataka' }],
    },
    {
      id: 'age_18_55',
      label: t('You are between 18 and 55', 'ನಿಮಗೆ 18 ರಿಂದ 55 ವರ್ಷ', 'आपकी उम्र 18 से 55 साल है'),
      failReason: t('Only for ages 18 to 55.', '18 ರಿಂದ 55 ವರ್ಷದವರಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ 18 से 55 साल की उम्र के लिए।'),
      source: { url: PORTAL, quote: 'Age limit should be between 18 to 55 years.' },
      all: [
        { fact: 'age', op: 'gte', value: 18 },
        { fact: 'age', op: 'lte', value: 55 },
      ],
    },
    {
      id: 'income_below_6_lakh',
      label: t('Family income below ₹6 lakh a year', 'ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ₹6 ಲಕ್ಷಕ್ಕಿಂತ ಕಡಿಮೆ', 'परिवार की सालाना आमदनी ₹6 लाख से कम'),
      failReason: t('The income limit is below ₹6 lakh a year.', 'ಆದಾಯ ಮಿತಿ ವರ್ಷಕ್ಕೆ ₹6 ಲಕ್ಷಕ್ಕಿಂತ ಕಡಿಮೆ.', 'आमदनी सीमा ₹6 लाख सालाना से कम है।'),
      source: { url: PORTAL, quote: 'Annual income of the applicant from all sources should be below Rs. 6,00,000/-.' },
      all: [{ fact: 'family_income', op: 'lt', value: 600_000 }],
    },
    {
      id: 'no_govt_job',
      label: t('Nobody in your family has a government job', 'ನಿಮ್ಮ ಕುಟುಂಬದಲ್ಲಿ ಯಾರೂ ಸರ್ಕಾರಿ ನೌಕರಿಯಲ್ಲಿಲ್ಲ', 'आपके परिवार में किसी की सरकारी नौकरी नहीं है'),
      failReason: t(
        'Not for families with a central or state government employee.',
        'ಕೇಂದ್ರ ಅಥವಾ ರಾಜ್ಯ ಸರ್ಕಾರಿ ನೌಕರರಿರುವ ಕುಟುಂಬಗಳಿಗೆ ಅಲ್ಲ.',
        'जिन परिवारों में केंद्र या राज्य सरकार का कर्मचारी है, उनके लिए नहीं।',
      ),
      source: { url: PORTAL, quote: "Any member of applicant's family should not be Central/State Government employee." },
      all: [{ fact: 'govt_employee_family', op: 'eq', value: false }],
    },
    {
      id: 'no_kmdc_help_5y',
      label: t(
        'No KMDC help for your family in the last 5 years',
        'ಕಳೆದ 5 ವರ್ಷಗಳಲ್ಲಿ ನಿಮ್ಮ ಕುಟುಂಬ ಈ ನಿಗಮದಿಂದ ಸೌಲಭ್ಯ ಪಡೆದಿಲ್ಲ',
        'पिछले 5 साल में आपके परिवार को इस निगम से मदद नहीं मिली',
      ),
      failReason: t(
        'Not if you or your family got any KMDC scheme in the last 5 years (education loans do not count).',
        'ನೀವು ಅಥವಾ ನಿಮ್ಮ ಕುಟುಂಬ ಕಳೆದ 5 ವರ್ಷಗಳಲ್ಲಿ ನಿಗಮದ ಯಾವುದೇ ಯೋಜನೆ ಪಡೆದಿದ್ದರೆ ಸಿಗುವುದಿಲ್ಲ (ಶಿಕ್ಷಣ ಸಾಲ ಲೆಕ್ಕಕ್ಕಿಲ್ಲ).',
        'अगर आपको या परिवार को पिछले 5 साल में निगम की कोई योजना मिली है तो नहीं (पढ़ाई का कर्ज़ नहीं गिना जाता)।',
      ),
      source: {
        url: PORTAL,
        quote:
          'Applicant or his/her family members should not have availed benefits under any other scheme (Excluding Arivu education loan and Foreign Education Loan Scheme) of the KMDCL in the last 5 years.',
      },
      all: [{ fact: 'corporation_benefit_before', op: 'neq', value: 'within_5y' }],
    },
  ],
  documents: [
    t('Aadhaar and bank passbook', 'ಆಧಾರ್ ಮತ್ತು ಬ್ಯಾಂಕ್ ಪಾಸ್‌ಬುಕ್', 'आधार और बैंक पासबुक'),
    t('Minority (caste) certificate and income certificate', 'ಅಲ್ಪಸಂಖ್ಯಾತ (ಜಾತಿ) ಪ್ರಮಾಣಪತ್ರ ಮತ್ತು ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ', 'अल्पसंख्यक (जाति) प्रमाणपत्र और आय प्रमाणपत्र'),
    t('A short project report', 'ಸಣ್ಣ ಯೋಜನಾ ವರದಿ', 'छोटी प्रोजेक्ट रिपोर्ट'),
    t('Self-declaration, and a self-declaration from a guarantor (surety)', 'ಸ್ವಯಂ ಘೋಷಣೆ, ಮತ್ತು ಜಾಮೀನುದಾರರ ಸ್ವಯಂ ಘೋಷಣೆ', 'स्व-घोषणा, और ज़मानतदार की स्व-घोषणा'),
  ],
  howToApply: t(
    'Apply on the KMDC online portal (kmdconline.karnataka.gov.in) with your mobile number when the scheme is open. Help: 8277799990.',
    'ಯೋಜನೆ ತೆರೆದಿರುವಾಗ ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯೊಂದಿಗೆ ನಿಗಮದ ಆನ್‌ಲೈನ್ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ (kmdconline.karnataka.gov.in) ಅರ್ಜಿ ಸಲ್ಲಿಸಿ. ಸಹಾಯ: 8277799990.',
    'योजना खुली होने पर अपने मोबाइल नंबर से निगम के ऑनलाइन पोर्टल (kmdconline.karnataka.gov.in) पर आवेदन करें। मदद: 8277799990।',
  ),
  applyUrl: PORTAL,
  window: {
    kind: 'unconfirmed',
    note: t(
      'Not in the 2026-27 call so far: the main KMDC call closed on 17 September 2026, and these two schemes were last open until 21 October 2025. Ask the KMDC district office whether they will be offered this year.',
      '2026-27ರ ಆಹ್ವಾನದಲ್ಲಿ ಇದುವರೆಗೆ ಇಲ್ಲ: ನಿಗಮದ ಮುಖ್ಯ ಆಹ್ವಾನ 17 ಸೆಪ್ಟೆಂಬರ್ 2026ಕ್ಕೆ ಮುಚ್ಚಿತು, ಈ ಎರಡು ಯೋಜನೆಗಳು ಕೊನೆಯದಾಗಿ 21 ಅಕ್ಟೋಬರ್ 2025ರವರೆಗೆ ತೆರೆದಿದ್ದವು. ಈ ವರ್ಷ ಇವು ಇರುತ್ತವೆಯೇ ಎಂದು ನಿಗಮದ ಜಿಲ್ಲಾ ಕಚೇರಿಯಲ್ಲಿ ಕೇಳಿ.',
      '2026-27 के आवेदन में अब तक नहीं: निगम का मुख्य आवेदन 17 सितंबर 2026 को बंद हुआ, और ये दोनों योजनाएँ आख़िरी बार 21 अक्टूबर 2025 तक खुली थीं। इस साल मिलेंगी या नहीं, निगम के ज़िला दफ़्तर से पूछें।',
    ),
  },
  sources: [
    { title: 'KMDC online portal: scheme texts and notices', url: PORTAL, date: '2026-12-07' },
    { title: 'KMDC: Shramashakthi', url: SHRAMASHAKTHI },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'Muslim tailor, ₹2 lakh income, no past help: eligible',
      facts: {
        is_minority: true, minority_religion: 'muslim', district: 'bidar', age: 32, family_income: 200_000,
        govt_employee_family: false, corporation_benefit_before: 'no',
      },
      expect: 'eligible',
    },
    {
      name: 'Christian applicant: not eligible',
      facts: {
        is_minority: true, minority_religion: 'christian', district: 'udupi', age: 32, family_income: 200_000,
        govt_employee_family: false, corporation_benefit_before: 'no',
      },
      expect: 'not_eligible',
      because: ['not_christian'],
    },
    {
      name: 'Got KMDC help 3 years ago: not eligible',
      facts: {
        is_minority: true, minority_religion: 'jain', district: 'belagavi', age: 40, family_income: 300_000,
        govt_employee_family: false, corporation_benefit_before: 'within_5y',
      },
      expect: 'not_eligible',
      because: ['no_kmdc_help_5y'],
    },
    {
      name: 'Not a minority: not eligible',
      facts: { is_minority: false, district: 'kolar', age: 35, govt_employee_family: false },
      expect: 'not_eligible',
      because: ['minority'],
    },
  ],
};
