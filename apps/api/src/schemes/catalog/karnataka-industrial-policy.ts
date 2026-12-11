import type { SchemeData } from '../scheme.schema.js';
import { t } from './text.js';

/**
 * Karnataka Industrial Policy 2025-30: the capital subsidy ("Investment Promotion Subsidy") for micro units.
 * Rules from the policy as published in the Gazette (G.O. CI 123 SPI 2024(e), 08.02.2025; page numbers are the PDF's)
 * and the operative guidelines approved on 10.04.2026.
 */
const GAZETTE = 'https://industries.karnataka.gov.in/storage/pdf-files/IndustrialPolicy2025-2030Gazette.pdf';
const GUIDELINES = 'https://investkarnataka.co.in/wp-content/uploads/2026/04/Karnataka.pdf';

export const karnatakaIndustrialPolicy: SchemeData = {
  id: 'karnataka-industrial-policy',
  name: t(
    'Karnataka Industrial Policy: capital subsidy for micro units',
    'ಕರ್ನಾಟಕ ಕೈಗಾರಿಕಾ ನೀತಿ: ಕಿರು ಘಟಕಗಳಿಗೆ ಬಂಡವಾಳ ಸಹಾಯಧನ',
    'कर्नाटक औद्योगिक नीति: सूक्ष्म इकाइयों को पूँजी सब्सिडी',
  ),
  runBy: t(
    'Department of Industries and Commerce, Karnataka (District Industries Centre)',
    'ಕೈಗಾರಿಕೆ ಮತ್ತು ವಾಣಿಜ್ಯ ಇಲಾಖೆ, ಕರ್ನಾಟಕ (ಜಿಲ್ಲಾ ಕೈಗಾರಿಕಾ ಕೇಂದ್ರ)',
    'उद्योग और वाणिज्य विभाग, कर्नाटक (ज़िला उद्योग केंद्र)',
  ),
  level: 'karnataka',
  benefitType: 'subsidy',
  benefit: t(
    'A grant on what you invest in land, building and machines: 25–30% (up to ₹25–30 lakh) in most taluks, 10% in Bengaluru Rural. 5% more for SC/ST, women, minority, disabled and ex-servicemen owners, and up to 5% more in backward taluks. Paid after production starts, with or without a bank loan.',
    'ಭೂಮಿ, ಕಟ್ಟಡ ಮತ್ತು ಯಂತ್ರಗಳ ಮೇಲಿನ ಹೂಡಿಕೆಗೆ ಅನುದಾನ: ಹೆಚ್ಚಿನ ತಾಲ್ಲೂಕುಗಳಲ್ಲಿ ಶೇ.25–30 (₹25–30 ಲಕ್ಷದವರೆಗೆ), ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರದಲ್ಲಿ ಶೇ.10. ಪ.ಜಾ/ಪ.ಪಂ, ಮಹಿಳೆ, ಅಲ್ಪಸಂಖ್ಯಾತ, ಅಂಗವಿಕಲ ಮತ್ತು ಮಾಜಿ ಸೈನಿಕ ಮಾಲೀಕರಿಗೆ ಶೇ.5 ಹೆಚ್ಚು, ಹಿಂದುಳಿದ ತಾಲ್ಲೂಕುಗಳಲ್ಲಿ ಶೇ.5ರವರೆಗೆ ಹೆಚ್ಚು. ಉತ್ಪಾದನೆ ಶುರುವಾದ ನಂತರ, ಬ್ಯಾಂಕ್ ಸಾಲ ಇದ್ದರೂ ಇಲ್ಲದಿದ್ದರೂ ಸಿಗುತ್ತದೆ.',
    'ज़मीन, इमारत और मशीनों में निवेश पर अनुदान: ज़्यादातर तालुकों में 25–30% (₹25–30 लाख तक), बेंगलुरु ग्रामीण में 10%। SC/ST, महिला, अल्पसंख्यक, दिव्यांग और पूर्व सैनिक मालिकों को 5% ज़्यादा, पिछड़े तालुकों में 5% तक और। उत्पादन शुरू होने के बाद मिलता है, बैंक कर्ज़ हो या न हो।',
  ),
  conditions: [
    {
      id: 'manufacturing',
      label: t('Your unit makes things (manufacturing)', 'ನಿಮ್ಮ ಘಟಕ ವಸ್ತುಗಳನ್ನು ತಯಾರಿಸುತ್ತದೆ', 'आपकी इकाई चीज़ें बनाती है (निर्माण)'),
      failReason: t(
        'For micro units, only manufacturing gets this subsidy; shops and services do not.',
        'ಕಿರು ಘಟಕಗಳಲ್ಲಿ ತಯಾರಿಕೆಗೆ ಮಾತ್ರ ಈ ಸಹಾಯಧನ; ಅಂಗಡಿ ಮತ್ತು ಸೇವೆಗಳಿಗೆ ಇಲ್ಲ.',
        'सूक्ष्म इकाइयों में सिर्फ़ निर्माण को यह सब्सिडी मिलती है; दुकान और सेवाओं को नहीं।',
      ),
      source: {
        url: GAZETTE,
        page: '76',
        quote:
          'Incentives and concessions under this policy shall primarily be available only for Manufacturing Enterprises / Industries and specified categories of service enterprises as listed in Annexure 4.',
      },
      all: [{ fact: 'activity_sector', op: 'eq', value: 'manufacturing' }],
    },
    {
      id: 'location',
      label: t(
        'Your unit is in Karnataka, outside Bengaluru Urban district',
        'ನಿಮ್ಮ ಘಟಕ ಕರ್ನಾಟಕದಲ್ಲಿ, ಬೆಂಗಳೂರು ನಗರ ಜಿಲ್ಲೆಯ ಹೊರಗಿದೆ',
        'आपकी इकाई कर्नाटक में, बेंगलुरु शहरी ज़िले के बाहर है',
      ),
      failReason: t(
        'Units in Bengaluru Urban district get no capital subsidy for micro units.',
        'ಬೆಂಗಳೂರು ನಗರ ಜಿಲ್ಲೆಯ ಕಿರು ಘಟಕಗಳಿಗೆ ಬಂಡವಾಳ ಸಹಾಯಧನ ಇಲ್ಲ.',
        'बेंगलुरु शहरी ज़िले की सूक्ष्म इकाइयों को पूँजी सब्सिडी नहीं मिलती।',
      ),
      source: { url: GAZETTE, page: '36', quote: 'Zone 3: 10% of VFA (max of INR 10 Lakh) (only Bengaluru Rural)' },
      all: [{ fact: 'district', op: 'not_in', value: ['bengaluru_urban', 'outside_karnataka'] }],
    },
    {
      id: 'new_or_expansion',
      label: t(
        'It is a new unit, or you are adding at least a quarter to its investment',
        'ಇದು ಹೊಸ ಘಟಕ, ಅಥವಾ ಅದರ ಹೂಡಿಕೆಗೆ ಕನಿಷ್ಠ ಕಾಲು ಭಾಗ ಸೇರಿಸುತ್ತಿದ್ದೀರಿ',
        'यह नई इकाई है, या आप इसके निवेश में कम से कम एक चौथाई जोड़ रहे हैं',
      ),
      failReason: t(
        'Only for new units, or for expansion that adds at least 25% of the original investment.',
        'ಹೊಸ ಘಟಕಗಳಿಗೆ, ಅಥವಾ ಮೂಲ ಹೂಡಿಕೆಯ ಕನಿಷ್ಠ ಶೇ.25 ಸೇರಿಸುವ ವಿಸ್ತರಣೆಗೆ ಮಾತ್ರ.',
        'सिर्फ़ नई इकाइयों के लिए, या ऐसे विस्तार के लिए जो शुरुआती निवेश का कम से कम 25% जोड़े।',
      ),
      source: {
        url: GAZETTE,
        page: '72',
        quote:
          'The existing enterprise must invest additional new capital to the tune of at least 25% of the fixed assets in the Expansion / Diversification / Modernization program.',
      },
      any: [
        { fact: 'business_stage', op: 'eq', value: 'new' },
        { fact: 'expansion_25pct', op: 'eq', value: true },
      ],
    },
    {
      id: 'not_excluded',
      label: t('Your kind of unit is not on the excluded list', 'ನಿಮ್ಮ ಘಟಕದ ಬಗೆ ಹೊರಗಿಟ್ಟ ಪಟ್ಟಿಯಲ್ಲಿಲ್ಲ', 'आपकी तरह की इकाई बाहर रखी गई सूची में नहीं है'),
      failReason: t(
        'Units like sawmills, beedi, firecrackers, brick kilns, popcorn, vermicompost, jaggery without FSSAI and small coffee roasting are excluded.',
        'ಮರ ಕೊಯ್ಯುವ ಮಿಲ್, ಬೀಡಿ, ಪಟಾಕಿ, ಇಟ್ಟಿಗೆ ಗೂಡು, ಪಾಪ್‌ಕಾರ್ನ್, ಎರೆಹುಳು ಗೊಬ್ಬರ, FSSAI ಇಲ್ಲದ ಬೆಲ್ಲ ಮತ್ತು ಸಣ್ಣ ಕಾಫಿ ಹುರಿಯುವ ಘಟಕಗಳನ್ನು ಹೊರಗಿಡಲಾಗಿದೆ.',
        'आरा मिल, बीड़ी, पटाखे, ईंट भट्ठा, पॉपकॉर्न, केंचुआ खाद, FSSAI के बिना गुड़ और छोटी कॉफ़ी भुनाई जैसी इकाइयाँ बाहर हैं।',
      ),
      source: {
        url: GAZETTE,
        page: '77',
        quote: 'Irrespective of the location / industrial activities, enterprises as listed in Annexure 5 will not be eligible for any incentives and concessions.',
      },
      all: [{ fact: 'ip_excluded_activity', op: 'eq', value: false }],
    },
  ],
  documents: [
    t('Common application form and subsidy application (from the DIC)', 'ಸಾಮಾನ್ಯ ಅರ್ಜಿ ನಮೂನೆ ಮತ್ತು ಸಹಾಯಧನ ಅರ್ಜಿ (ಡಿಐಸಿಯಿಂದ)', 'सामान्य आवेदन फ़ॉर्म और सब्सिडी आवेदन (DIC से)'),
    t('Udyam registration', 'ಉದ್ಯಮ್ ನೋಂದಣಿ', 'उद्यम पंजीकरण'),
    t('Rent agreement or land papers', 'ಬಾಡಿಗೆ ಒಪ್ಪಂದ ಅಥವಾ ಭೂಮಿ ದಾಖಲೆ', 'किराया अनुबंध या ज़मीन के काग़ज़'),
    t('Investment certificate from the bank or a CA, and the first sale bill', 'ಬ್ಯಾಂಕ್ ಅಥವಾ ಸಿಎಯಿಂದ ಹೂಡಿಕೆ ಪ್ರಮಾಣಪತ್ರ, ಮತ್ತು ಮೊದಲ ಮಾರಾಟದ ಬಿಲ್', 'बैंक या CA से निवेश प्रमाणपत्र, और पहली बिक्री का बिल'),
    t('Caste, disability or ex-servicemen certificate if you claim the higher rate', 'ಹೆಚ್ಚಿನ ದರ ಕೇಳಿದರೆ ಜಾತಿ, ಅಂಗವಿಕಲತೆ ಅಥವಾ ಮಾಜಿ ಸೈನಿಕ ಪ್ರಮಾಣಪತ್ರ', 'ज़्यादा दर माँगें तो जाति, दिव्यांगता या पूर्व सैनिक प्रमाणपत्र'),
    t('Photo of the name board, mostly in Kannada', 'ಹೆಚ್ಚಾಗಿ ಕನ್ನಡದಲ್ಲಿರುವ ನಾಮಫಲಕದ ಫೋಟೋ', 'नाम बोर्ड की फ़ोटो, ज़्यादातर कन्नड़ में'),
  ],
  howToApply: t(
    'Apply to the Joint Director of your District Industries Centre within 12 months of starting production (after that the claim is not accepted). Open all year. The money is paid in two parts, in the order claims were approved, so it can take time.',
    'ಉತ್ಪಾದನೆ ಶುರುವಾದ 12 ತಿಂಗಳೊಳಗೆ ನಿಮ್ಮ ಜಿಲ್ಲಾ ಕೈಗಾರಿಕಾ ಕೇಂದ್ರದ ಜಂಟಿ ನಿರ್ದೇಶಕರಿಗೆ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ (ನಂತರ ಸ್ವೀಕರಿಸುವುದಿಲ್ಲ). ವರ್ಷವಿಡೀ ತೆರೆದಿರುತ್ತದೆ. ಹಣ ಎರಡು ಕಂತುಗಳಲ್ಲಿ, ಮಂಜೂರಾದ ಕ್ರಮದಲ್ಲಿ ಬರುತ್ತದೆ, ಆದ್ದರಿಂದ ಸಮಯ ಹಿಡಿಯಬಹುದು.',
    'उत्पादन शुरू होने के 12 महीने के अंदर अपने ज़िला उद्योग केंद्र के संयुक्त निदेशक को आवेदन करें (उसके बाद दावा नहीं लिया जाता)। साल भर खुला रहता है। पैसा दो किस्तों में, मंज़ूरी के क्रम में आता है, इसलिए समय लग सकता है।',
  ),
  window: { kind: 'always' },
  sources: [
    { title: 'Karnataka Industrial Policy 2025-30, Gazette, G.O. CI 123 SPI 2024(e) dated 08.02.2025', url: GAZETTE, date: '2025-02-08' },
    { title: 'Operative guidelines 2025-30, approved 10.04.2026', url: GUIDELINES, date: '2026-04-10' },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'New food unit in Belagavi: eligible',
      facts: { business_stage: 'new', activity_sector: 'manufacturing', district: 'belagavi', ip_excluded_activity: false },
      expect: 'eligible',
    },
    {
      name: 'Running unit, expansion size not asked yet: maybe',
      facts: { business_stage: 'running', activity_sector: 'manufacturing', district: 'mysuru', ip_excluded_activity: false },
      expect: 'maybe',
      because: ['new_or_expansion'],
    },
    {
      name: 'Bengaluru Urban: not eligible',
      facts: { business_stage: 'new', activity_sector: 'manufacturing', district: 'bengaluru_urban', ip_excluded_activity: false },
      expect: 'not_eligible',
      because: ['location'],
    },
    {
      name: 'Tailoring service: not eligible',
      facts: { business_stage: 'running', activity_sector: 'services', district: 'kolar', expansion_25pct: true },
      expect: 'not_eligible',
      because: ['manufacturing'],
    },
  ],
};
