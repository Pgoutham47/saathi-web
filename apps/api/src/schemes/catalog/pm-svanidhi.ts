import type { SchemeData } from '../scheme.schema.js';
import { t } from './text.js';

const LOAN_OPS = 'https://pmsvanidhi.mohua.gov.in/Default/ViewFile/?id=Loan+Operations+Guidelines.pdf&path=MiscFiles';
const SCHEME = 'https://pmsvanidhi.mohua.gov.in/Default/ViewFile/?id=Scheme+Guidelines.pdf&path=MiscFiles';

/** Rules from the PM SVANidhi Loan Operational Guidelines (16 Sep 2025) and Scheme Guidelines (Nov 2025). */
export const pmSvanidhi: SchemeData = {
  id: 'pm-svanidhi',
  name: t('PM SVANidhi (street vendors)', 'ಪಿಎಂ ಸ್ವನಿಧಿ (ಬೀದಿ ವ್ಯಾಪಾರಿಗಳು)', 'पीएम स्वनिधि (रेहड़ी-पटरी वाले)'),
  runBy: t(
    'Ministry of Housing and Urban Affairs, with the Department of Financial Services; your town office (ULB) or block office',
    'ವಸತಿ ಮತ್ತು ನಗರ ವ್ಯವಹಾರಗಳ ಸಚಿವಾಲಯ, ಹಣಕಾಸು ಸೇವೆಗಳ ಇಲಾಖೆಯೊಂದಿಗೆ; ನಿಮ್ಮ ನಗರ ಸ್ಥಳೀಯ ಸಂಸ್ಥೆ ಅಥವಾ ತಾಲ್ಲೂಕು ಕಚೇರಿ',
    'आवास और शहरी कार्य मंत्रालय, वित्तीय सेवा विभाग के साथ; आपका नगर निकाय या ब्लॉक कार्यालय',
  ),
  level: 'central',
  benefitType: 'interest',
  benefit: t(
    'Working-capital loans without collateral: ₹15,000, then ₹25,000, then ₹50,000 after repaying each. 7% a year interest subsidy, up to ₹1,600 a year cashback for digital payments, and a RuPay credit card after the second loan.',
    'ಜಾಮೀನು ಇಲ್ಲದ ದುಡಿಮೆ ಬಂಡವಾಳ ಸಾಲ: ₹15,000, ತೀರಿಸಿದ ನಂತರ ₹25,000, ನಂತರ ₹50,000. ವರ್ಷಕ್ಕೆ 7% ಬಡ್ಡಿ ಸಹಾಯಧನ, ಡಿಜಿಟಲ್ ಪಾವತಿಗೆ ವರ್ಷಕ್ಕೆ ₹1,600 ವರೆಗೆ ಕ್ಯಾಶ್‌ಬ್ಯಾಕ್, ಎರಡನೇ ಸಾಲದ ನಂತರ ರುಪೇ ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್.',
    'बिना गारंटी कार्यशील पूँजी कर्ज़: ₹15,000, चुकाने के बाद ₹25,000, फिर ₹50,000। साल में 7% ब्याज सब्सिडी, डिजिटल भुगतान पर साल में ₹1,600 तक कैशबैक, और दूसरे कर्ज़ के बाद रुपे क्रेडिट कार्ड।',
  ),
  minLoan: 5_000,
  maxLoan: 50_000,
  conditions: [
    {
      id: 'street_vendor',
      label: t('You are a street vendor', 'ನೀವು ಬೀದಿ ವ್ಯಾಪಾರಿ', 'आप रेहड़ी-पटरी वाले हैं'),
      failReason: t(
        'Only for street vendors (cart, footpath, hawker, weekly market).',
        'ಬೀದಿ ವ್ಯಾಪಾರಿಗಳಿಗೆ ಮಾತ್ರ (ಗಾಡಿ, ಫುಟ್‌ಪಾತ್, ತಿರುಗಾಟದ ಮಾರಾಟ, ಸಂತೆ).',
        'सिर्फ़ रेहड़ी-पटरी वालों के लिए (ठेला, फ़ुटपाथ, फेरीवाले, हाट)।',
      ),
      source: {
        url: LOAN_OPS,
        page: '14',
        quote:
          "'Street Vendor' shall be engaged in vending activity aligning to the definition 1 mentioned in Street Vendors (Protection of Livelihood and Regulation of Street Vending) Act, 2014.",
      },
      all: [{ fact: 'activity_sector', op: 'eq', value: 'street_vending' }],
    },
    {
      id: 'age_18',
      label: t('You are 18 or older', 'ನಿಮಗೆ 18 ಅಥವಾ ಹೆಚ್ಚು ವರ್ಷ', 'आपकी उम्र 18 या ज़्यादा है'),
      failReason: t('You must be at least 18.', 'ಕನಿಷ್ಠ 18 ವರ್ಷ ಆಗಿರಬೇಕು.', 'उम्र कम से कम 18 साल होनी चाहिए।'),
      source: {
        url: LOAN_OPS,
        page: '11',
        quote: 'Must be an adult (minimum 18 years); no upper age limit.',
      },
      all: [{ fact: 'age', op: 'gte', value: 18 }],
    },
    {
      id: 'no_bad_loan',
      label: t('You have no loan in default', 'ನಿಮ್ಮ ಯಾವುದೇ ಸಾಲ ಡೀಫಾಲ್ಟ್ ಆಗಿಲ್ಲ', 'आपका कोई कर्ज़ डिफ़ॉल्ट नहीं है'),
      failReason: t(
        'The loan can be refused if another loan of yours is in default or written off. A low credit score alone is not a reason to refuse.',
        'ನಿಮ್ಮ ಬೇರೆ ಸಾಲ ಡೀಫಾಲ್ಟ್ ಅಥವಾ ರೈಟ್-ಆಫ್ ಆಗಿದ್ದರೆ ಸಾಲ ನಿರಾಕರಿಸಬಹುದು. ಕಡಿಮೆ ಕ್ರೆಡಿಟ್ ಸ್ಕೋರ್ ಮಾತ್ರ ನಿರಾಕರಣೆಗೆ ಕಾರಣವಲ್ಲ.',
        'अगर आपका कोई और कर्ज़ डिफ़ॉल्ट या राइट-ऑफ़ है तो कर्ज़ मना हो सकता है। सिर्फ़ कम क्रेडिट स्कोर मना करने की वजह नहीं।',
      ),
      source: {
        url: LOAN_OPS,
        page: '11',
        quote: 'Loan may be denied only if any existing loan is NPA or an account is written off by any LI.',
      },
      all: [{ fact: 'loan_default', op: 'eq', value: false }],
    },
  ],
  documents: [
    t(
      'Vending certificate or ID card from your town, or a Letter of Recommendation (you can apply for the letter with the loan)',
      'ನಗರದಿಂದ ಮಾರಾಟ ಪ್ರಮಾಣಪತ್ರ ಅಥವಾ ಗುರುತಿನ ಚೀಟಿ, ಅಥವಾ ಶಿಫಾರಸು ಪತ್ರ (ಸಾಲದೊಂದಿಗೆ ಪತ್ರಕ್ಕೂ ಅರ್ಜಿ ಹಾಕಬಹುದು)',
      'नगर से वेंडिंग प्रमाणपत्र या पहचान पत्र, या सिफ़ारिश पत्र (कर्ज़ के साथ पत्र के लिए भी आवेदन कर सकते हैं)',
    ),
    t('Aadhaar, linked to your mobile number', 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆಗೆ ಜೋಡಿಸಿದ ಆಧಾರ್', 'मोबाइल नंबर से जुड़ा आधार'),
    t('Savings bank passbook', 'ಉಳಿತಾಯ ಖಾತೆ ಪಾಸ್‌ಬುಕ್', 'बचत खाते की पासबुक'),
    t('A UPI ID linked to that bank account', 'ಆ ಖಾತೆಗೆ ಜೋಡಿಸಿದ UPI ಐಡಿ', 'उस खाते से जुड़ी UPI आईडी'),
  ],
  howToApply: t(
    'Apply on the PM SVANidhi portal or app, at your town or block office, or at a Common Service Centre. If you have no vending certificate, apply for a Letter of Recommendation with the loan; it should come within 15 days. Vendors in villages are covered only if they vend in a town, a census town or a peri-urban area.',
    'ಪಿಎಂ ಸ್ವನಿಧಿ ಪೋರ್ಟಲ್ ಅಥವಾ ಆ್ಯಪ್‌ನಲ್ಲಿ, ನಿಮ್ಮ ನಗರ ಅಥವಾ ತಾಲ್ಲೂಕು ಕಚೇರಿಯಲ್ಲಿ, ಅಥವಾ ಸಾಮಾನ್ಯ ಸೇವಾ ಕೇಂದ್ರದಲ್ಲಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ. ಮಾರಾಟ ಪ್ರಮಾಣಪತ್ರ ಇಲ್ಲದಿದ್ದರೆ ಸಾಲದೊಂದಿಗೆ ಶಿಫಾರಸು ಪತ್ರಕ್ಕೆ ಅರ್ಜಿ ಹಾಕಿ; 15 ದಿನಗಳಲ್ಲಿ ಬರಬೇಕು. ಹಳ್ಳಿಯ ವ್ಯಾಪಾರಿಗಳು ಪಟ್ಟಣ, ಜನಗಣತಿ ಪಟ್ಟಣ ಅಥವಾ ನಗರದಂಚಿನ ಪ್ರದೇಶದಲ್ಲಿ ಮಾರಿದರೆ ಮಾತ್ರ ಒಳಗೊಳ್ಳುತ್ತಾರೆ.',
    'पीएम स्वनिधि पोर्टल या ऐप पर, अपने नगर या ब्लॉक कार्यालय में, या कॉमन सर्विस सेंटर पर आवेदन करें। वेंडिंग प्रमाणपत्र न हो तो कर्ज़ के साथ सिफ़ारिश पत्र के लिए आवेदन करें; 15 दिन में आना चाहिए। गाँव के विक्रेता तभी शामिल हैं जब वे शहर, जनगणना कस्बे या शहर से लगे इलाक़े में बेचते हों।',
  ),
  applyUrl: 'https://pmsvanidhi.mohua.gov.in/',
  window: { kind: 'always' },
  sources: [
    {
      title: 'PM SVANidhi Loan Operational Guidelines (16 September 2025)',
      url: LOAN_OPS,
      date: '2025-09-16',
    },
    { title: 'PM SVANidhi Scheme Guidelines (November 2025)', url: SCHEME },
    {
      title: 'PIB backgrounder, 30 May 2026',
      url: 'https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/may/doc2026530879401.pdf',
      date: '2026-05-30',
    },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'Street vendor, 40, no default: eligible',
      facts: {
        activity_sector: 'street_vending',
        age: 40,
        loan_default: false,
      },
      expect: 'eligible',
    },
    {
      name: 'Tailor (not a street vendor): not eligible',
      facts: { activity_sector: 'services', age: 40, loan_default: false },
      expect: 'not_eligible',
      because: ['street_vendor'],
    },
    {
      name: 'Vendor with a loan in default: not eligible',
      facts: { activity_sector: 'street_vending', age: 30, loan_default: true },
      expect: 'not_eligible',
      because: ['no_bad_loan'],
    },
  ],
};
