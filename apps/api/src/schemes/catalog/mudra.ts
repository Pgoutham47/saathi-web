import type { SchemeData } from '../scheme.schema.js';
import { t } from './text.js';

const FAQ = 'https://www.mudra.org.in/FAQ';
const OFFERINGS = 'https://www.mudra.org.in/offerings';
const JANSAMARTH = 'https://www.jansamarth.in/business-loan-pradhan-mantri-mudra-yojana-scheme';
const TARUN_PLUS = 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2068019';

/** Rules from the MUDRA FAQ and offerings pages, JanSamarth (DFS) and the Tarun Plus notification release. */
export const mudra: SchemeData = {
  id: 'mudra',
  name: t('PM MUDRA loan', 'ಪಿಎಂ ಮುದ್ರಾ ಸಾಲ', 'पीएम मुद्रा लोन'),
  runBy: t(
    'Department of Financial Services, through banks, small finance banks, NBFCs and microfinance institutions',
    'ಹಣಕಾಸು ಸೇವೆಗಳ ಇಲಾಖೆ, ಬ್ಯಾಂಕ್‌ಗಳು, ಸಣ್ಣ ಹಣಕಾಸು ಬ್ಯಾಂಕ್‌ಗಳು, ಎನ್‌ಬಿಎಫ್‌ಸಿ ಮತ್ತು ಮೈಕ್ರೋಫೈನಾನ್ಸ್ ಸಂಸ್ಥೆಗಳ ಮೂಲಕ',
    'वित्तीय सेवा विभाग, बैंकों, स्मॉल फ़ाइनेंस बैंकों, एनबीएफ़सी और माइक्रोफ़ाइनेंस संस्थाओं के ज़रिए',
  ),
  level: 'central',
  benefitType: 'loan',
  benefit: t(
    'A business loan without collateral: Shishu up to ₹50,000, Kishor up to ₹5 lakh, Tarun up to ₹10 lakh, Tarun Plus up to ₹20 lakh. No subsidy; the bank sets the interest.',
    'ಜಾಮೀನು ಇಲ್ಲದ ವ್ಯಾಪಾರ ಸಾಲ: ಶಿಶು ₹50,000 ವರೆಗೆ, ಕಿಶೋರ್ ₹5 ಲಕ್ಷ ವರೆಗೆ, ತರುಣ್ ₹10 ಲಕ್ಷ ವರೆಗೆ, ತರುಣ್ ಪ್ಲಸ್ ₹20 ಲಕ್ಷ ವರೆಗೆ. ಸಬ್ಸಿಡಿ ಇಲ್ಲ; ಬಡ್ಡಿಯನ್ನು ಬ್ಯಾಂಕ್ ನಿರ್ಧರಿಸುತ್ತದೆ.',
    'बिना गारंटी का कारोबारी कर्ज़: शिशु ₹50,000 तक, किशोर ₹5 लाख तक, तरुण ₹10 लाख तक, तरुण प्लस ₹20 लाख तक। सब्सिडी नहीं; ब्याज बैंक तय करता है।',
  ),
  maxLoan: 2_000_000,
  conditions: [
    {
      id: 'business_activity',
      label: t(
        'Your work is making, trading, a service or an activity like dairy or poultry',
        'ನಿಮ್ಮ ಕೆಲಸ ತಯಾರಿಕೆ, ವ್ಯಾಪಾರ, ಸೇವೆ ಅಥವಾ ಹೈನು, ಕೋಳಿ ಸಾಕಣೆಯಂತಹದು',
        'आपका काम बनाना, व्यापार, सेवा या डेयरी-मुर्गी पालन जैसा है',
      ),
      failReason: t(
        'MUDRA does not give crop loans; ask the bank about a Kisan Credit Card instead.',
        'ಮುದ್ರಾದಲ್ಲಿ ಬೆಳೆ ಸಾಲ ಸಿಗುವುದಿಲ್ಲ; ಬದಲಿಗೆ ಕಿಸಾನ್ ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್ ಬಗ್ಗೆ ಬ್ಯಾಂಕ್‌ನಲ್ಲಿ ಕೇಳಿ.',
        'मुद्रा में फ़सल कर्ज़ नहीं मिलता; इसके बजाय बैंक से किसान क्रेडिट कार्ड के बारे में पूछें।',
      ),
      source: { url: OFFERINGS, quote: '(excluding crop loans, land improvement such as canal, irrigation and wells)' },
      all: [{ fact: 'activity_sector', op: 'in', value: ['manufacturing', 'trading', 'services', 'street_vending', 'agri_allied'] }],
    },
    {
      id: 'no_default',
      label: t('You have not defaulted on a loan', 'ನೀವು ಸಾಲ ಬಾಕಿ ಉಳಿಸಿಲ್ಲ (ಡೀಫಾಲ್ಟ್ ಆಗಿಲ್ಲ)', 'आपने कोई कर्ज़ डिफ़ॉल्ट नहीं किया'),
      failReason: t(
        'Banks do not give MUDRA loans to people who defaulted on a loan. Settle the old loan first.',
        'ಸಾಲ ಬಾಕಿ ಉಳಿಸಿದವರಿಗೆ ಬ್ಯಾಂಕ್‌ಗಳು ಮುದ್ರಾ ಸಾಲ ನೀಡುವುದಿಲ್ಲ. ಮೊದಲು ಹಳೆಯ ಸಾಲ ತೀರಿಸಿ.',
        'डिफ़ॉल्ट करने वालों को बैंक मुद्रा कर्ज़ नहीं देते। पहले पुराना कर्ज़ निपटाएँ।',
      ),
      source: {
        url: JANSAMARTH,
        quote: 'The applicant should not be a defaulter to any bank or financial institution and should have a satisfactory credit track record.',
      },
      all: [{ fact: 'loan_default', op: 'eq', value: false }],
    },
    {
      id: 'up_to_20_lakh',
      label: t('You need ₹20 lakh or less', 'ನಿಮಗೆ ₹20 ಲಕ್ಷ ಅಥವಾ ಕಡಿಮೆ ಬೇಕು', 'आपको ₹20 लाख या कम चाहिए'),
      failReason: t('MUDRA loans go up to ₹20 lakh.', 'ಮುದ್ರಾ ಸಾಲ ₹20 ಲಕ್ಷದವರೆಗೆ ಮಾತ್ರ.', 'मुद्रा कर्ज़ ₹20 लाख तक ही है।'),
      source: { url: FAQ, page: 'Q38', quote: 'eligible applicant under PMMY loans, whose loan requirement is up to 20 lakh' },
      all: [{ fact: 'loan_amount', op: 'lte', value: 2_000_000 }],
    },
    {
      id: 'tarun_plus_repaid',
      label: t(
        'For more than ₹10 lakh: you fully repaid a Tarun loan before',
        '₹10 ಲಕ್ಷಕ್ಕಿಂತ ಹೆಚ್ಚಿಗೆ: ಹಿಂದೆ ತರುಣ್ ಸಾಲ ಪೂರ್ತಿ ತೀರಿಸಿದ್ದೀರಿ',
        '₹10 लाख से ज़्यादा के लिए: आपने पहले तरुण कर्ज़ पूरा चुकाया है',
      ),
      failReason: t(
        'Above ₹10 lakh (Tarun Plus) is only for people who took and fully repaid a Tarun loan. You can ask for up to ₹10 lakh.',
        '₹10 ಲಕ್ಷಕ್ಕಿಂತ ಹೆಚ್ಚು (ತರುಣ್ ಪ್ಲಸ್) ತರುಣ್ ಸಾಲ ಪಡೆದು ಪೂರ್ತಿ ತೀರಿಸಿದವರಿಗೆ ಮಾತ್ರ. ನೀವು ₹10 ಲಕ್ಷದವರೆಗೆ ಕೇಳಬಹುದು.',
        '₹10 लाख से ऊपर (तरुण प्लस) सिर्फ़ उनके लिए है जिन्होंने तरुण कर्ज़ लेकर पूरा चुकाया। आप ₹10 लाख तक माँग सकते हैं।',
      ),
      source: {
        url: TARUN_PLUS,
        quote: 'would be available to the entrepreneurs who have availed and successfully repaid previous loans under the Tarun category.',
      },
      when: [{ fact: 'loan_amount', op: 'gt', value: 1_000_000 }],
      all: [{ fact: 'mudra_tarun_repaid', op: 'eq', value: true }],
    },
  ],
  documents: [
    t('Identity proof: Aadhaar, voter ID, PAN or driving licence', 'ಗುರುತಿನ ಪುರಾವೆ: ಆಧಾರ್, ಮತದಾರರ ಚೀಟಿ, ಪ್ಯಾನ್ ಅಥವಾ ಚಾಲನಾ ಪರವಾನಗಿ', 'पहचान का सबूत: आधार, वोटर आईडी, पैन या ड्राइविंग लाइसेंस'),
    t('Proof of where you live', 'ವಾಸಸ್ಥಳದ ಪುರಾವೆ', 'आप कहाँ रहते हैं इसका सबूत'),
    t('2 photographs', '2 ಭಾವಚಿತ್ರಗಳು', '2 फ़ोटो'),
    t('Price quotation for the machines or goods you will buy', 'ಖರೀದಿಸುವ ಯಂತ್ರ ಅಥವಾ ಸರಕಿನ ದರಪಟ್ಟಿ', 'जो मशीन या सामान ख़रीदेंगे उसका कोटेशन'),
    t(
      'Above ₹50,000: 6 months of bank statements and a simple project plan',
      '₹50,000 ಕ್ಕಿಂತ ಹೆಚ್ಚಿಗೆ: 6 ತಿಂಗಳ ಬ್ಯಾಂಕ್ ಸ್ಟೇಟ್‌ಮೆಂಟ್ ಮತ್ತು ಸರಳ ಯೋಜನಾ ವರದಿ',
      '₹50,000 से ऊपर: 6 महीने का बैंक स्टेटमेंट और एक सरल प्रोजेक्ट योजना',
    ),
  ],
  howToApply: t(
    'Apply at any bank branch, or online on JanSamarth or Udyamimitra. Open all year. No agent is needed and nobody should charge you to apply.',
    'ಯಾವುದೇ ಬ್ಯಾಂಕ್ ಶಾಖೆಯಲ್ಲಿ, ಅಥವಾ ಜನಸಮರ್ಥ್ ಅಥವಾ ಉದ್ಯಮಿಮಿತ್ರದಲ್ಲಿ ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ. ವರ್ಷವಿಡೀ ತೆರೆದಿರುತ್ತದೆ. ಏಜೆಂಟ್ ಬೇಕಿಲ್ಲ, ಅರ್ಜಿಗೆ ಯಾರೂ ಹಣ ಕೇಳಬಾರದು.',
    'किसी भी बैंक शाखा में, या जनसमर्थ या उद्यमीमित्र पर ऑनलाइन आवेदन करें। साल भर खुला रहता है। किसी एजेंट की ज़रूरत नहीं, आवेदन के लिए कोई पैसा न ले।',
  ),
  applyUrl: 'https://www.jansamarth.in/',
  window: { kind: 'always' },
  sources: [
    { title: 'MUDRA FAQ', url: FAQ },
    { title: 'MUDRA offerings', url: OFFERINGS },
    { title: 'JanSamarth: PMMY business loan (DFS)', url: JANSAMARTH },
    { title: 'PIB: Tarun Plus notified, 25 October 2024', url: TARUN_PLUS, date: '2024-10-25' },
    { title: 'PIB: CGFMU continued to 2031, 11 November 2026', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2334977', date: '2026-11-11' },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'Kolar tailor asking ₹50,000: eligible',
      facts: { business_stage: 'running', activity_sector: 'services', loan_amount: 50_000, loan_default: false },
      expect: 'eligible',
    },
    {
      name: 'Crop farmer: not eligible',
      facts: { activity_sector: 'crop_farming', loan_amount: 100_000, loan_default: false },
      expect: 'not_eligible',
      because: ['business_activity'],
    },
    {
      name: 'Defaulter: not eligible',
      facts: { activity_sector: 'trading', loan_amount: 200_000, loan_default: true },
      expect: 'not_eligible',
      because: ['no_default'],
    },
    {
      name: '₹15 lakh, Tarun history not asked yet: maybe',
      facts: { activity_sector: 'manufacturing', loan_amount: 1_500_000, loan_default: false },
      expect: 'maybe',
      because: ['tarun_plus_repaid'],
    },
    {
      name: '₹15 lakh with a repaid Tarun loan: eligible',
      facts: { activity_sector: 'manufacturing', loan_amount: 1_500_000, loan_default: false, mudra_tarun_repaid: true },
      expect: 'eligible',
    },
    {
      name: '₹25 lakh: not eligible',
      facts: { activity_sector: 'manufacturing', loan_amount: 2_500_000, loan_default: false, mudra_tarun_repaid: true },
      expect: 'not_eligible',
      because: ['up_to_20_lakh'],
    },
  ],
};
