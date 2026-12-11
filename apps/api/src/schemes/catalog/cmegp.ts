import type { SchemeData } from '../scheme.schema.js';
import { t } from './text.js';

/** The last guidelines in force (G.O. CI 134 CSC 2015, revised 19.02.2018). The official copy is not online; this is a copy hosted elsewhere. */
const G = 'https://www.msmekipathshala.com/webkype/assets/pdf/CMEGP%20GUIDELINES-REVISED-ENGLISH.pdf';
const PORTAL = 'https://cmegp.kar.nic.in/Home.aspx';

const SPECIAL = t(
  'SC, ST, OBC, minorities, women, ex-servicemen and people with disabilities',
  'ಪರಿಶಿಷ್ಟ ಜಾತಿ, ಪಂಗಡ, ಹಿಂದುಳಿದ ವರ್ಗ, ಅಲ್ಪಸಂಖ್ಯಾತರು, ಮಹಿಳೆಯರು, ಮಾಜಿ ಸೈನಿಕರು ಮತ್ತು ಅಂಗವಿಕಲರು',
  'SC, ST, OBC, अल्पसंख्यक, महिलाएँ, पूर्व सैनिक और दिव्यांग',
);

/**
 * Karnataka's Chief Minister's Self Employment Generation Programme. Discontinued from 2020-21 (portal notice);
 * kept in the catalog so applicants who ask about it are told plainly, and sent to PMEGP.
 */
export const cmegp: SchemeData = {
  id: 'cmegp',
  name: t("Chief Minister's Self Employment Generation Programme (CMEGP)", 'ಮುಖ್ಯಮಂತ್ರಿಗಳ ಸ್ವಯಂ ಉದ್ಯೋಗ ಸೃಜನ ಯೋಜನೆ (CMEGP)', 'मुख्यमंत्री स्वरोज़गार सृजन कार्यक्रम (CMEGP)'),
  runBy: t(
    'Karnataka Department of Industries and Commerce, through District Industries Centres and the Khadi and Village Industries Board',
    'ಕರ್ನಾಟಕ ಕೈಗಾರಿಕೆ ಮತ್ತು ವಾಣಿಜ್ಯ ಇಲಾಖೆ, ಜಿಲ್ಲಾ ಕೈಗಾರಿಕಾ ಕೇಂದ್ರಗಳು ಮತ್ತು ಖಾದಿ ಮತ್ತು ಗ್ರಾಮೋದ್ಯೋಗ ಮಂಡಳಿ ಮೂಲಕ',
    'कर्नाटक उद्योग और वाणिज्य विभाग, ज़िला उद्योग केंद्रों और खादी व ग्रामोद्योग बोर्ड के ज़रिए',
  ),
  level: 'karnataka',
  benefitType: 'subsidy',
  benefit: t(
    'A bank loan up to ₹10 lakh for a new unit in a village, with a 25% subsidy (35% for special categories).',
    'ಹಳ್ಳಿಯಲ್ಲಿ ಹೊಸ ಘಟಕಕ್ಕೆ ₹10 ಲಕ್ಷದವರೆಗೆ ಬ್ಯಾಂಕ್ ಸಾಲ, 25% ಸಹಾಯಧನ (ವಿಶೇಷ ವರ್ಗಗಳಿಗೆ 35%).',
    'गाँव में नई इकाई के लिए ₹10 लाख तक बैंक कर्ज़, 25% सब्सिडी (विशेष वर्ग के लिए 35%)।',
  ),
  maxLoan: 1_000_000,
  conditions: [
    {
      id: 'new_unit',
      label: t('It is a new business', 'ಇದು ಹೊಸ ವ್ಯಾಪಾರ', 'यह नया कारोबार है'),
      failReason: t(
        'Only for new units, not for growing a running business.',
        'ಹೊಸ ಘಟಕಗಳಿಗೆ ಮಾತ್ರ, ನಡೆಯುತ್ತಿರುವ ವ್ಯಾಪಾರ ವಿಸ್ತರಣೆಗೆ ಅಲ್ಲ.',
        'सिर्फ़ नई इकाइयों के लिए, चल रहे कारोबार को बढ़ाने के लिए नहीं।',
      ),
      source: {
        url: G,
        page: '8',
        quote: 'Units opting for Expansion/Modernization/Diversification are not eligible.',
      },
      all: [{ fact: 'business_stage', op: 'eq', value: 'new' }],
    },
    {
      id: 'rural',
      label: t('The business is in a village', 'ವ್ಯಾಪಾರ ಹಳ್ಳಿಯಲ್ಲಿದೆ', 'कारोबार गाँव में है'),
      failReason: t('Only for units in villages and small towns.', 'ಹಳ್ಳಿ ಮತ್ತು ಸಣ್ಣ ಪಟ್ಟಣಗಳ ಘಟಕಗಳಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ गाँवों और छोटे कस्बों की इकाइयों के लिए।'),
      source: { url: G, page: '12', quote: 'For Rural unemployed youths only' },
      all: [{ fact: 'area', op: 'eq', value: 'rural' }],
    },
    {
      id: 'activity',
      label: t('Making things or a service', 'ವಸ್ತು ತಯಾರಿಕೆ ಅಥವಾ ಸೇವೆ', 'चीज़ें बनाना या सेवा'),
      failReason: t('Only manufacturing and service units.', 'ತಯಾರಿಕೆ ಮತ್ತು ಸೇವಾ ಘಟಕಗಳಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ निर्माण और सेवा इकाइयों के लिए।'),
      source: {
        url: G,
        page: '1',
        quote: 'All economically viable manufacturing and service activities are eligible under this scheme.',
      },
      all: [
        {
          fact: 'activity_sector',
          op: 'in',
          value: ['manufacturing', 'services'],
        },
      ],
    },
    {
      id: 'age_18',
      label: t('You are 18 or older', 'ನಿಮಗೆ 18 ಅಥವಾ ಹೆಚ್ಚು ವರ್ಷ', 'आपकी उम्र 18 या ज़्यादा है'),
      failReason: t('You must be at least 18.', 'ಕನಿಷ್ಠ 18 ವರ್ಷ ಆಗಿರಬೇಕು.', 'उम्र कम से कम 18 साल होनी चाहिए।'),
      source: { url: G, page: '7', quote: 'Minimum 18 years' },
      all: [{ fact: 'age', op: 'gte', value: 18 }],
    },
    {
      id: 'age_max_general',
      label: t('General category: 35 or younger', 'ಸಾಮಾನ್ಯ ವರ್ಗ: 35 ಅಥವಾ ಕಡಿಮೆ ವರ್ಷ', 'सामान्य वर्ग: 35 या कम उम्र'),
      failReason: t('The age limit is 35 for the general category.', 'ಸಾಮಾನ್ಯ ವರ್ಗಕ್ಕೆ ವಯೋಮಿತಿ 35.', 'सामान्य वर्ग के लिए उम्र सीमा 35 है।'),
      source: {
        url: G,
        page: '7',
        quote: 'Maximum 35 years for General Category',
      },
      when: [
        { fact: 'social_category', op: 'eq', value: 'general' },
        { fact: 'gender', op: 'neq', value: 'female' },
        { fact: 'is_minority', op: 'eq', value: false },
      ],
      all: [{ fact: 'age', op: 'lte', value: 35 }],
    },
    {
      id: 'age_max_special',
      label: t('45 or younger', '45 ಅಥವಾ ಕಡಿಮೆ ವರ್ಷ', '45 या कम उम्र'),
      failReason: {
        en: `The age limit is 45 for ${SPECIAL.en}.`,
        kn: `${SPECIAL.kn}ರಿಗೆ ವಯೋಮಿತಿ 45.`,
        hi: `${SPECIAL.hi} के लिए उम्र सीमा 45 है।`,
      },
      source: {
        url: G,
        page: '7',
        quote: 'Maximum 45 years for Special Category (SC/ST/OBC/minorities/Ex-servicemen/PH/ Women)',
      },
      all: [{ fact: 'age', op: 'lte', value: 45 }],
    },
    {
      id: 'up_to_10_lakh',
      label: t('The project costs ₹10 lakh or less', 'ಯೋಜನಾ ವೆಚ್ಚ ₹10 ಲಕ್ಷ ಅಥವಾ ಕಡಿಮೆ', 'प्रोजेक्ट की लागत ₹10 लाख या कम'),
      failReason: t('Projects up to ₹10 lakh only.', '₹10 ಲಕ್ಷದವರೆಗಿನ ಯೋಜನೆಗಳಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ ₹10 लाख तक के प्रोजेक्ट।'),
      source: {
        url: G,
        page: '4',
        quote: 'projects cost of Rs.10.00 lakhs. (maximum) with provision for first cycle of working capital',
      },
      all: [{ fact: 'loan_amount', op: 'lte', value: 1_000_000 }],
    },
    {
      id: 'no_earlier_subsidy',
      label: t('You have not had a government subsidy before', 'ಹಿಂದೆ ಸರ್ಕಾರಿ ಸಹಾಯಧನ ಪಡೆದಿಲ್ಲ', 'आपको पहले सरकारी सब्सिडी नहीं मिली'),
      failReason: t('Not for people who already got PMEGP or another scheme.', 'ಈಗಾಗಲೇ PMEGP ಅಥವಾ ಬೇರೆ ಯೋಜನೆ ಪಡೆದವರಿಗೆ ಅಲ್ಲ.', 'उनके लिए नहीं जिन्हें पहले PMEGP या कोई और योजना मिल चुकी है।'),
      source: {
        url: G,
        page: '8',
        quote: 'The entrepreneurs who have availed loans / benefits under PMEGP or any other schemes are not eligible.',
      },
      all: [{ fact: 'got_govt_subsidy_before', op: 'eq', value: false }],
    },
  ],
  documents: [t('No applications are being taken.', 'ಅರ್ಜಿಗಳನ್ನು ಸ್ವೀಕರಿಸುತ್ತಿಲ್ಲ.', 'आवेदन नहीं लिए जा रहे।')],
  howToApply: t(
    'This scheme is closed. Look at PMEGP instead: it gives a similar subsidy for new units.',
    'ಈ ಯೋಜನೆ ಮುಚ್ಚಿದೆ. ಬದಲಿಗೆ PMEGP ನೋಡಿ: ಹೊಸ ಘಟಕಗಳಿಗೆ ಇದೇ ರೀತಿಯ ಸಹಾಯಧನ ನೀಡುತ್ತದೆ.',
    'यह योजना बंद है। इसके बजाय PMEGP देखें: यह नई इकाइयों को ऐसी ही सब्सिडी देती है।',
  ),
  window: {
    kind: 'paused',
    note: t(
      'Discontinued from 2020-21; no new applications are taken. The official portal sends applicants to PMEGP.',
      '2020-21ರಿಂದ ಸ್ಥಗಿತಗೊಂಡಿದೆ; ಹೊಸ ಅರ್ಜಿಗಳನ್ನು ಸ್ವೀಕರಿಸುತ್ತಿಲ್ಲ. ಅಧಿಕೃತ ಪೋರ್ಟಲ್ ಅರ್ಜಿದಾರರನ್ನು PMEGPಗೆ ಕಳುಹಿಸುತ್ತದೆ.',
      '2020-21 से बंद; नए आवेदन नहीं लिए जाते। आधिकारिक पोर्टल आवेदकों को PMEGP पर भेजता है।',
    ),
  },
  sources: [
    { title: 'CMEGP portal (notice: discontinued from 2020-21)', url: PORTAL },
    {
      title: 'Revised CMEGP guidelines, G.O. CI 134 CSC 2015 (copy hosted by msmekipathshala.com)',
      url: G,
      date: '2018-02-19',
    },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'Kolar tailor with a running business: not eligible (new units only)',
      facts: {
        business_stage: 'running',
        area: 'rural',
        activity_sector: 'services',
        age: 35,
        social_category: 'general',
        gender: 'male',
        is_minority: false,
        loan_amount: 50_000,
      },
      expect: 'not_eligible',
      because: ['new_unit'],
    },
    {
      name: 'Woman, 42, new village unit: eligible on the rules (but closed)',
      facts: {
        business_stage: 'new',
        area: 'rural',
        activity_sector: 'manufacturing',
        age: 42,
        social_category: 'general',
        gender: 'female',
        is_minority: false,
        loan_amount: 500_000,
        got_govt_subsidy_before: false,
      },
      expect: 'eligible',
    },
    {
      name: 'General man, 40: not eligible (age)',
      facts: {
        business_stage: 'new',
        area: 'rural',
        activity_sector: 'services',
        age: 40,
        social_category: 'general',
        gender: 'male',
        is_minority: false,
        loan_amount: 300_000,
        got_govt_subsidy_before: false,
      },
      expect: 'not_eligible',
      because: ['age_max_general'],
    },
  ],
};
