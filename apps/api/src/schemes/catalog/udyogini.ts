import type { SchemeData } from '../scheme.schema.js';
import { t } from './text.js';

/** Revised Udyogini guidelines, G.O. ಮಮಇ 74 ಮಅನಿ 2026 dated 07.09.2026 (Kannada, scanned; page numbers are the PDF's). */
const GO = 'https://kswdc.karnataka.gov.in/uploads/media_to_upload1788862451.pdf';
const CALL = 'https://kswdc.karnataka.gov.in/uploads/30-11-2026_1793340751.pdf';
const PAGE = 'https://kswdc.karnataka.gov.in/21/udyogini/en';

export const udyogini: SchemeData = {
  id: 'udyogini',
  name: t('Udyogini (KSWDC)', 'ಉದ್ಯೋಗಿನಿ (ಕೆಎಸ್‌ಡಬ್ಲ್ಯೂಡಿಸಿ)', 'उद्योगिनी (केएसडब्ल्यूडीसी)'),
  runBy: t(
    "Karnataka State Women's Development Corporation (Department of Women and Child Development)",
    'ಕರ್ನಾಟಕ ರಾಜ್ಯ ಮಹಿಳಾ ಅಭಿವೃದ್ಧಿ ನಿಗಮ (ಮಹಿಳಾ ಮತ್ತು ಮಕ್ಕಳ ಅಭಿವೃದ್ಧಿ ಇಲಾಖೆ)',
    'कर्नाटक राज्य महिला विकास निगम (महिला और बाल विकास विभाग)',
  ),
  level: 'karnataka',
  benefitType: 'subsidy',
  benefit: t(
    'A bank loan of ₹50,000 to ₹3 lakh with a subsidy: 75% (up to ₹2 lakh) for SC/ST women, 30% (up to ₹90,000) for other women.',
    '₹50,000 ರಿಂದ ₹3 ಲಕ್ಷದವರೆಗೆ ಬ್ಯಾಂಕ್ ಸಾಲ, ಸಹಾಯಧನದೊಂದಿಗೆ: ಪರಿಶಿಷ್ಟ ಜಾತಿ/ಪಂಗಡದ ಮಹಿಳೆಯರಿಗೆ 75% (₹2 ಲಕ್ಷದವರೆಗೆ), ಇತರ ಮಹಿಳೆಯರಿಗೆ 30% (₹90,000 ವರೆಗೆ).',
    '₹50,000 से ₹3 लाख तक बैंक कर्ज़, सब्सिडी के साथ: SC/ST महिलाओं को 75% (₹2 लाख तक), बाक़ी महिलाओं को 30% (₹90,000 तक)।',
  ),
  minLoan: 50_000,
  maxLoan: 300_000,
  conditions: [
    {
      id: 'woman',
      label: t('You are a woman or a transgender person', 'ನೀವು ಮಹಿಳೆ ಅಥವಾ ತೃತೀಯ ಲಿಂಗಿ', 'आप महिला या ट्रांसजेंडर हैं'),
      failReason: t('Only for women and transgender persons.', 'ಮಹಿಳೆಯರು ಮತ್ತು ತೃತೀಯ ಲಿಂಗಿಗಳಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ महिलाओं और ट्रांसजेंडर व्यक्तियों के लिए।'),
      source: { url: GO, page: '6', quote: 'ಲಿಂಗತ್ವ ಅಲ್ಪಸಂಖ್ಯಾತರು, ಲೈಂಗಿಕ ಕಾರ್ಯಕರ್ತೆಯರು, ಹೆಚ್.ಐ.ವಿ/ಏಡ್ಸ್ ಬಾಧಿತ/ಸೋಂಕಿತ ಮಹಿಳೆಯರಿಗೆ ಗರಿಷ್ಠ ರೂ. 3.00 ಲಕ್ಷ ಬ್ಯಾಂಕ್ ಸಾಲ' },
      all: [{ fact: 'gender', op: 'in', value: ['female', 'transgender'] }],
    },
    {
      id: 'age_21_55',
      label: t('You are between 21 and 55', 'ನಿಮಗೆ 21 ರಿಂದ 55 ವರ್ಷ', 'आपकी उम्र 21 से 55 साल है'),
      failReason: t('Only for ages 21 to 55.', '21 ರಿಂದ 55 ವರ್ಷದವರಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ 21 से 55 साल की उम्र के लिए।'),
      source: { url: GO, page: '6', quote: 'ಅರ್ಜಿದಾರರು 21 ರಿಂದ 55 ವರ್ಷದೊಳಗಿರಬೇಕು.' },
      all: [
        { fact: 'age', op: 'gte', value: 21 },
        { fact: 'age', op: 'lte', value: 55 },
      ],
    },
    {
      id: 'karnataka',
      label: t('You live in Karnataka', 'ನೀವು ಕರ್ನಾಟಕದಲ್ಲಿ ವಾಸಿಸುತ್ತೀರಿ', 'आप कर्नाटक में रहते हैं'),
      failReason: t(
        'Only for permanent residents of Karnataka for at least 5 years.',
        'ಕನಿಷ್ಠ 5 ವರ್ಷಗಳಿಂದ ಕರ್ನಾಟಕದ ಖಾಯಂ ನಿವಾಸಿಗಳಿಗೆ ಮಾತ್ರ.',
        'सिर्फ़ कम से कम 5 साल से कर्नाटक के स्थायी निवासियों के लिए।',
      ),
      source: {
        url: GO,
        page: '6',
        quote: 'ಕರ್ನಾಟಕ ರಾಜ್ಯದ ಖಾಯಂ ನಿವಾಸಿಯಾಗಿರಬೇಕು ಕನಿಷ್ಠ 05 ವರ್ಷದಿಂದ ಕರ್ನಾಟಕ ರಾಜ್ಯದಲ್ಲೇ ಖಾಯಂ ನಿವಾಸಿಯಾಗಿರಬೇಕು.',
      },
      all: [{ fact: 'district', op: 'neq', value: 'outside_karnataka' }],
    },
    {
      id: 'income_sc_st',
      label: t('SC/ST: family income ₹2.40 lakh a year or less', 'ಪರಿಶಿಷ್ಟ ಜಾತಿ/ಪಂಗಡ: ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ₹2.40 ಲಕ್ಷ ಅಥವಾ ಕಡಿಮೆ', 'SC/ST: परिवार की सालाना आमदनी ₹2.40 लाख या कम'),
      failReason: t('The income limit for SC/ST women is ₹2.40 lakh a year.', 'ಪರಿಶಿಷ್ಟ ಜಾತಿ/ಪಂಗಡದ ಮಹಿಳೆಯರಿಗೆ ಆದಾಯ ಮಿತಿ ವರ್ಷಕ್ಕೆ ₹2.40 ಲಕ್ಷ.', 'SC/ST महिलाओं के लिए आमदनी सीमा ₹2.40 लाख सालाना है।'),
      source: { url: GO, page: '6', quote: 'ಪರಿಶಿಷ್ಟ ಜಾತಿ/ಪರಿಶಿಷ್ಟ ವರ್ಗದ ಮಹಿಳೆಯರಿಗೆ ಆದಾಯ ಮಿತಿ ರೂ. 2.40 ಲಕ್ಷ' },
      when: [{ fact: 'social_category', op: 'in', value: ['sc', 'st'] }],
      all: [{ fact: 'family_income', op: 'lte', value: 240_000 }],
    },
    {
      id: 'income_others',
      label: t('Family income ₹1.75 lakh a year or less', 'ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ₹1.75 ಲಕ್ಷ ಅಥವಾ ಕಡಿಮೆ', 'परिवार की सालाना आमदनी ₹1.75 लाख या कम'),
      failReason: t('The income limit is ₹1.75 lakh a year.', 'ಆದಾಯ ಮಿತಿ ವರ್ಷಕ್ಕೆ ₹1.75 ಲಕ್ಷ.', 'आमदनी सीमा ₹1.75 लाख सालाना है।'),
      source: { url: GO, page: '6', quote: 'ಇತರೇ ವರ್ಗದ ಮಹಿಳೆಯರಿಗೆ ಆದಾಯ ಮಿತಿ ರೂ. 1.75 ಲಕ್ಷ' },
      when: [{ fact: 'social_category', op: 'in', value: ['general', 'obc'] }],
      all: [{ fact: 'family_income', op: 'lte', value: 175_000 }],
    },
    {
      id: 'up_to_3_lakh',
      label: t('You need ₹3 lakh or less', 'ನಿಮಗೆ ₹3 ಲಕ್ಷ ಅಥವಾ ಕಡಿಮೆ ಬೇಕು', 'आपको ₹3 लाख या कम चाहिए'),
      failReason: t('Udyogini loans go up to ₹3 lakh.', 'ಉದ್ಯೋಗಿನಿ ಸಾಲ ₹3 ಲಕ್ಷದವರೆಗೆ ಮಾತ್ರ.', 'उद्योगिनी कर्ज़ ₹3 लाख तक ही है।'),
      source: { url: GO, page: '8', quote: 'ಗರಿಷ್ಠ ರೂ.3.00 ಲಕ್ಷ ಮೀರದಂತೆ' },
      all: [{ fact: 'loan_amount', op: 'lte', value: 300_000 }],
    },
  ],
  documents: [
    t('Address proof: voter ID with Aadhaar, or ration card', 'ವಿಳಾಸ ಪುರಾವೆ: ಆಧಾರ್‌ನೊಂದಿಗೆ ಮತದಾರರ ಚೀಟಿ, ಅಥವಾ ಪಡಿತರ ಚೀಟಿ', 'पते का सबूत: आधार के साथ वोटर आईडी, या राशन कार्ड'),
    t('Passbook of a nationalised bank account (name, account number, IFSC)', 'ರಾಷ್ಟ್ರೀಕೃತ ಬ್ಯಾಂಕ್ ಖಾತೆಯ ಪಾಸ್‌ಬುಕ್ (ಹೆಸರು, ಖಾತೆ ಸಂಖ್ಯೆ, IFSC)', 'राष्ट्रीयकृत बैंक खाते की पासबुक (नाम, खाता संख्या, IFSC)'),
    t('Income and caste certificates from the Tahsildar', 'ತಹಶೀಲ್ದಾರರಿಂದ ಆದಾಯ ಮತ್ತು ಜಾತಿ ಪ್ರಮಾಣಪತ್ರ', 'तहसीलदार से आय और जाति प्रमाणपत्र'),
    t('Age proof (birth or school certificate)', 'ವಯಸ್ಸಿನ ಪುರಾವೆ (ಜನನ ಅಥವಾ ಶಾಲಾ ಪ್ರಮಾಣಪತ್ರ)', 'उम्र का सबूत (जन्म या स्कूल प्रमाणपत्र)'),
    t('Project report in the given format', 'ನಿಗದಿತ ನಮೂನೆಯಲ್ಲಿ ಯೋಜನಾ ವರದಿ', 'तय फ़ॉर्मेट में प्रोजेक्ट रिपोर्ट'),
  ],
  howToApply: t(
    'When KSWDC calls for applications (a newspaper notice, once a year), apply online through Seva Sindhu, Grama One, Karnataka One or Bengaluru One. Aadhaar must be linked to your mobile and your bank account. Not for women who got Udyogini in the last 10 years.',
    'ನಿಗಮ ಅರ್ಜಿ ಕರೆದಾಗ (ವರ್ಷಕ್ಕೊಮ್ಮೆ ಪತ್ರಿಕಾ ಪ್ರಕಟಣೆ), ಸೇವಾ ಸಿಂಧು, ಗ್ರಾಮ ಒನ್, ಕರ್ನಾಟಕ ಒನ್ ಅಥವಾ ಬೆಂಗಳೂರು ಒನ್ ಮೂಲಕ ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ. ಆಧಾರ್ ಮೊಬೈಲ್ ಮತ್ತು ಬ್ಯಾಂಕ್ ಖಾತೆಗೆ ಜೋಡಣೆಯಾಗಿರಬೇಕು. ಕಳೆದ 10 ವರ್ಷಗಳಲ್ಲಿ ಉದ್ಯೋಗಿನಿ ಪಡೆದವರಿಗೆ ಅಲ್ಲ.',
    'जब निगम आवेदन माँगे (साल में एक बार अख़बार में सूचना), सेवा सिंधु, ग्राम वन, कर्नाटक वन या बेंगलुरु वन से ऑनलाइन आवेदन करें। आधार मोबाइल और बैंक खाते से जुड़ा होना चाहिए। पिछले 10 साल में उद्योगिनी पाने वालों के लिए नहीं।',
  ),
  applyUrl: 'https://sevasindhu.karnataka.gov.in/',
  window: {
    kind: 'periodic',
    opens: '2026-10-30',
    closes: '2026-11-30',
    note: t(
      'The 2026-27 call closed on 30 November 2026. The next call is announced in newspapers. If you applied before and were not selected, you need not apply again.',
      '2026-27ರ ಅರ್ಜಿ ಆಹ್ವಾನ 30 ನವೆಂಬರ್ 2026ಕ್ಕೆ ಮುಗಿದಿದೆ. ಮುಂದಿನ ಆಹ್ವಾನ ಪತ್ರಿಕೆಗಳಲ್ಲಿ ಪ್ರಕಟವಾಗುತ್ತದೆ. ಹಿಂದೆ ಅರ್ಜಿ ಹಾಕಿ ಆಯ್ಕೆಯಾಗದಿದ್ದರೆ ಮತ್ತೆ ಹಾಕಬೇಕಿಲ್ಲ.',
      '2026-27 का आवेदन 30 नवंबर 2026 को बंद हो गया। अगली सूचना अख़बारों में आती है। अगर पहले आवेदन किया था और चयन नहीं हुआ, तो फिर से आवेदन ज़रूरी नहीं।',
    ),
  },
  sources: [
    { title: 'Revised Udyogini guidelines, G.O. dated 07.09.2026 (Kannada)', url: GO, date: '2026-09-07' },
    { title: 'KSWDC 2026-27 call for applications', url: CALL, date: '2026-10-30' },
    { title: 'KSWDC Udyogini page', url: PAGE },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'Kolar tailor (a man): not eligible',
      facts: { gender: 'male', age: 35, district: 'kolar', social_category: 'general', loan_amount: 50_000 },
      expect: 'not_eligible',
      because: ['woman'],
    },
    {
      name: 'SC woman, 30, income not asked yet: maybe',
      facts: { gender: 'female', age: 30, district: 'mysuru', social_category: 'sc', loan_amount: 150_000 },
      expect: 'maybe',
      because: ['income_sc_st'],
    },
    {
      name: 'OBC woman with ₹1.5 lakh family income: eligible',
      facts: { gender: 'female', age: 40, district: 'kolar', social_category: 'obc', family_income: 150_000, loan_amount: 100_000 },
      expect: 'eligible',
    },
    {
      name: 'General woman with ₹2 lakh family income: not eligible',
      facts: { gender: 'female', age: 40, district: 'kolar', social_category: 'general', family_income: 200_000, loan_amount: 100_000 },
      expect: 'not_eligible',
      because: ['income_others'],
    },
    {
      name: 'Woman aged 60: not eligible',
      facts: { gender: 'female', age: 60, district: 'kolar', social_category: 'general', family_income: 100_000, loan_amount: 100_000 },
      expect: 'not_eligible',
      because: ['age_21_55'],
    },
  ],
};
