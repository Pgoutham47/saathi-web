import type { SchemeData } from '../scheme.schema.js';
import { t } from './text.js';

const FEATURES = 'https://www.standupmitra.in/Home/SUISchemes';
const MYSCHEME = 'https://www.myscheme.gov.in/schemes/sui';
const CABINET = 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2334979';

/** Rules from the Stand-Up India scheme features (standupmitra.in), myScheme, and the Cabinet decision of 11 Nov 2026. */
export const standUpIndia: SchemeData = {
  id: 'stand-up-india',
  name: t('Stand-Up India', 'ಸ್ಟ್ಯಾಂಡ್-ಅಪ್ ಇಂಡಿಯಾ', 'स्टैंड-अप इंडिया'),
  runBy: t(
    'Department of Financial Services, with SIDBI, through all scheduled commercial bank branches',
    'ಹಣಕಾಸು ಸೇವೆಗಳ ಇಲಾಖೆ, ಸಿಡ್ಬಿಯೊಂದಿಗೆ, ಎಲ್ಲ ವಾಣಿಜ್ಯ ಬ್ಯಾಂಕ್ ಶಾಖೆಗಳ ಮೂಲಕ',
    'वित्तीय सेवा विभाग, सिडबी के साथ, सभी अनुसूचित वाणिज्यिक बैंक शाखाओं के ज़रिए',
  ),
  level: 'central',
  benefitType: 'loan',
  benefit: t(
    'A bank loan above ₹10 lakh and up to ₹1 crore, for up to 85% of the cost of a new business, repaid over up to 7 years.',
    'ಹೊಸ ವ್ಯಾಪಾರದ ವೆಚ್ಚದ 85% ವರೆಗೆ, ₹10 ಲಕ್ಷಕ್ಕಿಂತ ಹೆಚ್ಚು ಮತ್ತು ₹1 ಕೋಟಿವರೆಗೆ ಬ್ಯಾಂಕ್ ಸಾಲ, 7 ವರ್ಷಗಳವರೆಗೆ ಮರುಪಾವತಿ.',
    'नए कारोबार की लागत के 85% तक, ₹10 लाख से ऊपर और ₹1 करोड़ तक का बैंक कर्ज़, 7 साल तक में चुकाना।',
  ),
  minLoan: 1_000_001,
  maxLoan: 10_000_000,
  conditions: [
    {
      id: 'woman_or_sc_st',
      label: t('You are a woman, or from SC or ST', 'ನೀವು ಮಹಿಳೆ, ಅಥವಾ ಪರಿಶಿಷ್ಟ ಜಾತಿ/ಪಂಗಡದವರು', 'आप महिला हैं, या SC/ST से हैं'),
      failReason: t('Only for women, and for SC and ST entrepreneurs.', 'ಮಹಿಳೆಯರಿಗೆ ಮತ್ತು ಪರಿಶಿಷ್ಟ ಜಾತಿ/ಪಂಗಡದ ಉದ್ಯಮಿಗಳಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ महिलाओं और SC/ST उद्यमियों के लिए।'),
      source: {
        url: MYSCHEME,
        quote: 'If the applicant is a male, he must be from SC / ST category.',
      },
      any: [
        { fact: 'gender', op: 'eq', value: 'female' },
        { fact: 'social_category', op: 'in', value: ['sc', 'st'] },
      ],
    },
    {
      id: 'age_18',
      label: t('You are 18 or older', 'ನಿಮಗೆ 18 ಅಥವಾ ಹೆಚ್ಚು ವರ್ಷ', 'आपकी उम्र 18 या ज़्यादा है'),
      failReason: t('You must be at least 18.', 'ಕನಿಷ್ಠ 18 ವರ್ಷ ಆಗಿರಬೇಕು.', 'उम्र कम से कम 18 साल होनी चाहिए।'),
      source: {
        url: FEATURES,
        quote: 'SC/ST and/or woman entrepreneurs, above 18 years of age.',
      },
      all: [{ fact: 'age', op: 'gte', value: 18 }],
    },
    {
      id: 'new_enterprise',
      label: t('It is a new business, your first one', 'ಇದು ಹೊಸ ವ್ಯಾಪಾರ, ನಿಮ್ಮ ಮೊದಲನೆಯದು', 'यह नया कारोबार है, आपका पहला'),
      failReason: t(
        'Only for starting a new business that is your first venture, not for one already running.',
        'ನಿಮ್ಮ ಮೊದಲ ಹೊಸ ವ್ಯಾಪಾರ ಶುರು ಮಾಡಲು ಮಾತ್ರ, ಈಗಾಗಲೇ ನಡೆಯುತ್ತಿರುವುದಕ್ಕೆ ಅಲ್ಲ.',
        'सिर्फ़ अपना पहला नया कारोबार शुरू करने के लिए, पहले से चल रहे के लिए नहीं।',
      ),
      source: {
        url: FEATURES,
        quote: 'Green field signifies, in this context, the first time venture of the beneficiary in the manufacturing, services, agri-allied activities or the trading sector.',
      },
      all: [
        { fact: 'business_stage', op: 'eq', value: 'new' },
        { fact: 'first_business', op: 'eq', value: true },
      ],
    },
    {
      id: 'sector',
      label: t('Making, trading, services or dairy/poultry-type work', 'ತಯಾರಿಕೆ, ವ್ಯಾಪಾರ, ಸೇವೆ ಅಥವಾ ಹೈನು/ಕೋಳಿ ಸಾಕಣೆಯಂತಹ ಕೆಲಸ', 'बनाना, व्यापार, सेवा या डेयरी/मुर्गी पालन जैसा काम'),
      failReason: t('Not for crop farming.', 'ಬೆಳೆ ಕೃಷಿಗೆ ಅಲ್ಲ.', 'फ़सल खेती के लिए नहीं।'),
      source: {
        url: CABINET,
        quote: 'Eligible Sectors: Manufacturing, Services, Trading and Agri allied activities.',
      },
      all: [
        {
          fact: 'activity_sector',
          op: 'in',
          value: ['manufacturing', 'trading', 'services', 'agri_allied'],
        },
      ],
    },
    {
      id: 'no_default',
      label: t('You have not defaulted on a loan', 'ನೀವು ಸಾಲ ಬಾಕಿ ಉಳಿಸಿಲ್ಲ (ಡೀಫಾಲ್ಟ್ ಆಗಿಲ್ಲ)', 'आपने कोई कर्ज़ डिफ़ॉल्ट नहीं किया'),
      failReason: t('Not for people in default to a bank.', 'ಬ್ಯಾಂಕ್‌ಗೆ ಬಾಕಿ ಉಳಿಸಿದವರಿಗೆ ಅಲ್ಲ.', 'बैंक के डिफ़ॉल्टर के लिए नहीं।'),
      source: {
        url: FEATURES,
        quote: 'Borrower should not be in default to any bank/financial institution.',
      },
      all: [{ fact: 'loan_default', op: 'eq', value: false }],
    },
    {
      id: 'amount_range',
      label: t('You need more than ₹10 lakh, up to ₹1 crore', 'ನಿಮಗೆ ₹10 ಲಕ್ಷಕ್ಕಿಂತ ಹೆಚ್ಚು, ₹1 ಕೋಟಿವರೆಗೆ ಬೇಕು', 'आपको ₹10 लाख से ज़्यादा, ₹1 करोड़ तक चाहिए'),
      failReason: t(
        'Stand-Up India loans are above ₹10 lakh. For less, MUDRA is the scheme to use.',
        'ಸ್ಟ್ಯಾಂಡ್-ಅಪ್ ಇಂಡಿಯಾ ಸಾಲ ₹10 ಲಕ್ಷಕ್ಕಿಂತ ಹೆಚ್ಚಿಗೆ. ಅದಕ್ಕಿಂತ ಕಡಿಮೆಗೆ ಮುದ್ರಾ ಸರಿಯಾದ ಯೋಜನೆ.',
        'स्टैंड-अप इंडिया कर्ज़ ₹10 लाख से ऊपर का है। उससे कम के लिए मुद्रा सही योजना है।',
      ),
      source: {
        url: CABINET,
        quote: 'amounts above Rs.10.00 lakh and upto Rs.1.00 crore (upto 85% of the project cost).',
      },
      all: [
        { fact: 'loan_amount', op: 'gt', value: 1_000_000 },
        { fact: 'loan_amount', op: 'lte', value: 10_000_000 },
      ],
    },
  ],
  documents: [
    t('Identity and address proof', 'ಗುರುತು ಮತ್ತು ವಿಳಾಸದ ಪುರಾವೆ', 'पहचान और पते का सबूत'),
    t('SC/ST certificate, if applying as SC/ST', 'ಪರಿಶಿಷ್ಟ ಜಾತಿ/ಪಂಗಡ ಪ್ರಮಾಣಪತ್ರ (ಅನ್ವಯಿಸಿದರೆ)', 'SC/ST प्रमाणपत्र, अगर लागू हो'),
    t('Project report and projected balance sheets', 'ಯೋಜನಾ ವರದಿ ಮತ್ತು ಅಂದಾಜು ಬ್ಯಾಲೆನ್ಸ್ ಶೀಟ್', 'प्रोजेक्ट रिपोर्ट और अनुमानित बैलेंस शीट'),
    t('Business address proof or rent agreement', 'ವ್ಯಾಪಾರದ ವಿಳಾಸದ ಪುರಾವೆ ಅಥವಾ ಬಾಡಿಗೆ ಒಪ್ಪಂದ', 'कारोबार के पते का सबूत या किराया अनुबंध'),
    t('At least 10% of the project cost as your own money', 'ಯೋಜನಾ ವೆಚ್ಚದ ಕನಿಷ್ಠ 10% ನಿಮ್ಮ ಸ್ವಂತ ಹಣ', 'प्रोजेक्ट लागत का कम से कम 10% अपना पैसा'),
  ],
  howToApply: t(
    'Apply at a bank branch, on standupmitra.in, or through the Lead District Manager of your district.',
    'ಬ್ಯಾಂಕ್ ಶಾಖೆಯಲ್ಲಿ, standupmitra.in ನಲ್ಲಿ, ಅಥವಾ ನಿಮ್ಮ ಜಿಲ್ಲೆಯ ಲೀಡ್ ಡಿಸ್ಟ್ರಿಕ್ಟ್ ಮ್ಯಾನೇಜರ್ ಮೂಲಕ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.',
    'बैंक शाखा में, standupmitra.in पर, या अपने ज़िले के लीड डिस्ट्रिक्ट मैनेजर के ज़रिए आवेदन करें।',
  ),
  applyUrl: 'https://www.standupmitra.in/',
  window: {
    kind: 'unconfirmed',
    note: t(
      'The scheme closed on 31 March 2025. The Cabinet approved it again until March 2031 on 11 November 2026, but the portal still says closed. Ask your bank whether it is taking applications.',
      'ಈ ಯೋಜನೆ 31 ಮಾರ್ಚ್ 2025ಕ್ಕೆ ಮುಚ್ಚಿತ್ತು. 11 ನವೆಂಬರ್ 2026ರಂದು ಸಚಿವ ಸಂಪುಟ ಮಾರ್ಚ್ 2031ರವರೆಗೆ ಮತ್ತೆ ಅನುಮೋದಿಸಿದೆ, ಆದರೆ ಪೋರ್ಟಲ್ ಇನ್ನೂ ಮುಚ್ಚಿದೆ ಎನ್ನುತ್ತದೆ. ಅರ್ಜಿ ತೆಗೆದುಕೊಳ್ಳುತ್ತಿದೆಯೇ ಎಂದು ನಿಮ್ಮ ಬ್ಯಾಂಕ್‌ನಲ್ಲಿ ಕೇಳಿ.',
      'यह योजना 31 मार्च 2025 को बंद हुई थी। 11 नवंबर 2026 को कैबिनेट ने इसे मार्च 2031 तक फिर मंज़ूरी दी, पर पोर्टल अभी भी बंद बताता है। अपने बैंक से पूछें कि आवेदन ले रहे हैं या नहीं।',
    ),
  },
  sources: [
    {
      title: 'Stand-Up India scheme features (standupmitra.in)',
      url: FEATURES,
    },
    { title: 'myScheme: Stand-Up India', url: MYSCHEME },
    {
      title: 'PIB: Cabinet continues Stand-Up India to 2031, 11 November 2026',
      url: CABINET,
      date: '2026-11-11',
    },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'Woman starting her first business with ₹25 lakh: eligible',
      facts: {
        gender: 'female',
        social_category: 'general',
        age: 30,
        business_stage: 'new',
        first_business: true,
        activity_sector: 'manufacturing',
        loan_default: false,
        loan_amount: 2_500_000,
      },
      expect: 'eligible',
    },
    {
      name: 'General-category man: not eligible',
      facts: {
        gender: 'male',
        social_category: 'general',
        age: 35,
        business_stage: 'new',
        activity_sector: 'services',
        loan_default: false,
        loan_amount: 2_000_000,
      },
      expect: 'not_eligible',
      because: ['woman_or_sc_st'],
    },
    {
      name: 'SC man, new business, first-business answer missing: maybe',
      facts: {
        gender: 'male',
        social_category: 'sc',
        age: 40,
        business_stage: 'new',
        activity_sector: 'trading',
        loan_default: false,
        loan_amount: 1_500_000,
      },
      expect: 'maybe',
      because: ['new_enterprise'],
    },
    {
      name: 'Woman asking ₹5 lakh: not eligible (use MUDRA)',
      facts: {
        gender: 'female',
        age: 30,
        business_stage: 'new',
        first_business: true,
        activity_sector: 'services',
        loan_default: false,
        loan_amount: 500_000,
      },
      expect: 'not_eligible',
      because: ['amount_range'],
    },
    {
      name: 'Running business: not eligible',
      facts: {
        gender: 'female',
        age: 30,
        business_stage: 'running',
        activity_sector: 'services',
        loan_default: false,
        loan_amount: 1_500_000,
      },
      expect: 'not_eligible',
      because: ['new_enterprise'],
    },
  ],
};
