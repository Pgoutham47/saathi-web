import { VISHWAKARMA_TRADES } from '../../profile/facts.js';
import type { SchemeData } from '../scheme.schema.js';
import { t } from './text.js';

const V = 'https://pmvishwakarma.gov.in/cdn/MiscFiles/eng_v30.0_PM_Vishwakarma_Guidelines_final.pdf';

/** Rules from the PM Vishwakarma implementation guidelines v30.0 (page numbers are the PDF's pages). */
export const pmVishwakarma: SchemeData = {
  id: 'pm-vishwakarma',
  name: t('PM Vishwakarma', 'ಪಿಎಂ ವಿಶ್ವಕರ್ಮ', 'पीएम विश्वकर्मा'),
  runBy: t(
    'Ministry of MSME, with the Skill Development Ministry and the Department of Financial Services',
    'ಎಂಎಸ್‌ಎಂಇ ಸಚಿವಾಲಯ, ಕೌಶಲ್ಯ ಅಭಿವೃದ್ಧಿ ಸಚಿವಾಲಯ ಮತ್ತು ಹಣಕಾಸು ಸೇವೆಗಳ ಇಲಾಖೆಯೊಂದಿಗೆ',
    'एमएसएमई मंत्रालय, कौशल विकास मंत्रालय और वित्तीय सेवा विभाग के साथ',
  ),
  level: 'central',
  benefitType: 'interest',
  benefit: t(
    'Collateral-free loan of ₹1 lakh, then ₹2 lakh, at 5% interest; a toolkit worth up to ₹15,000; paid training at ₹500 a day; a certificate and ID card.',
    'ಜಾಮೀನು ಇಲ್ಲದೆ ₹1 ಲಕ್ಷ, ನಂತರ ₹2 ಲಕ್ಷ ಸಾಲ, 5% ಬಡ್ಡಿಗೆ; ₹15,000 ವರೆಗಿನ ಉಪಕರಣ ಕಿಟ್; ದಿನಕ್ಕೆ ₹500 ಭತ್ಯೆಯೊಂದಿಗೆ ತರಬೇತಿ; ಪ್ರಮಾಣಪತ್ರ ಮತ್ತು ಗುರುತಿನ ಚೀಟಿ.',
    'बिना गारंटी ₹1 लाख, फिर ₹2 लाख का कर्ज़, 5% ब्याज पर; ₹15,000 तक का टूलकिट; ₹500 रोज़ के भत्ते के साथ प्रशिक्षण; प्रमाणपत्र और पहचान पत्र।',
  ),
  maxLoan: 300_000,
  conditions: [
    {
      id: 'hand_trade',
      label: t('You work with your hands and tools', 'ನೀವು ಕೈ ಮತ್ತು ಉಪಕರಣಗಳಿಂದ ಕೆಲಸ ಮಾಡುತ್ತೀರಿ', 'आप हाथ और औज़ारों से काम करते हैं'),
      failReason: t(
        'Only for artisans and craftspeople who make or service things with their hands.',
        'ಕೈಯಿಂದ ತಯಾರಿಸುವ ಅಥವಾ ಸೇವೆ ನೀಡುವ ಕುಶಲಕರ್ಮಿಗಳಿಗೆ ಮಾತ್ರ.',
        'सिर्फ़ हाथ से बनाने या सेवा देने वाले कारीगरों के लिए।',
      ),
      source: {
        url: V,
        page: '27',
        quote:
          'An artisan or craftsperson working with hands and tools and engaged in one of the family-based traditional trades specified in Para 2.3, in the unorganized or informal sector, on self-employment basis',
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
      id: 'listed_trade',
      label: t('Your trade is one of the 18 listed trades', 'ನಿಮ್ಮ ಕಸುಬು ಪಟ್ಟಿಯಲ್ಲಿರುವ 18ರಲ್ಲಿ ಒಂದು', 'आपका काम सूची के 18 कामों में से एक है'),
      failReason: t(
        'Only for the 18 listed traditional trades (carpenter, blacksmith, potter, tailor, barber and others).',
        'ಪಟ್ಟಿಯಲ್ಲಿರುವ 18 ಸಾಂಪ್ರದಾಯಿಕ ಕಸುಬುಗಳಿಗೆ ಮಾತ್ರ (ಬಡಗಿ, ಕಮ್ಮಾರ, ಕುಂಬಾರ, ದರ್ಜಿ, ಕ್ಷೌರಿಕ ಮತ್ತು ಇತರರು).',
        'सिर्फ़ सूची के 18 पारंपरिक कामों के लिए (बढ़ई, लोहार, कुम्हार, दर्ज़ी, नाई और अन्य)।',
      ),
      source: {
        url: V,
        page: '27',
        quote: 'engaged in one of the family-based traditional trades specified in Para 2.3',
      },
      all: [
        {
          fact: 'traditional_trade',
          op: 'in',
          value: VISHWAKARMA_TRADES.map((o) => o.value),
        },
      ],
    },
    {
      id: 'family_trade',
      label: t(
        'You learned the trade in your family or from a traditional master',
        'ನೀವು ಈ ಕಸುಬನ್ನು ಕುಟುಂಬದಲ್ಲಿ ಅಥವಾ ಸಾಂಪ್ರದಾಯಿಕ ಗುರುವಿನಿಂದ ಕಲಿತಿದ್ದೀರಿ',
        'आपने यह काम परिवार में या पारंपरिक गुरु से सीखा',
      ),
      failReason: t(
        'Only for people traditionally engaged in the trade; the panchayat or town head checks this.',
        'ಸಾಂಪ್ರದಾಯಿಕವಾಗಿ ಈ ಕಸುಬು ಮಾಡುವವರಿಗೆ ಮಾತ್ರ; ಪಂಚಾಯಿತಿ ಅಥವಾ ಪಟ್ಟಣದ ಮುಖ್ಯಸ್ಥರು ಇದನ್ನು ಪರಿಶೀಲಿಸುತ್ತಾರೆ.',
        'सिर्फ़ उनके लिए जो पारंपरिक रूप से यह काम करते हैं; पंचायत या नगर प्रमुख इसकी जाँच करते हैं।',
      ),
      source: {
        url: V,
        page: '32',
        quote: 'will also ascertain that the beneficiary has been traditionally engaged in the trade on self-employment basis',
      },
      all: [{ fact: 'family_trade', op: 'eq', value: true }],
    },
    {
      id: 'age_18',
      label: t('You are 18 or older', 'ನಿಮಗೆ 18 ಅಥವಾ ಹೆಚ್ಚು ವರ್ಷ', 'आपकी उम्र 18 या ज़्यादा है'),
      failReason: t('You must be at least 18.', 'ಕನಿಷ್ಠ 18 ವರ್ಷ ಆಗಿರಬೇಕು.', 'उम्र कम से कम 18 साल होनी चाहिए।'),
      source: {
        url: V,
        page: '27',
        quote: 'The minimum age of the beneficiary should be 18 years on the date of registration.',
      },
      all: [{ fact: 'age', op: 'gte', value: 18 }],
    },
    {
      id: 'no_recent_scheme_loan',
      label: t(
        'No loan under another government self-employment scheme in the last 5 years (a fully repaid MUDRA or SVANidhi loan is fine)',
        'ಕಳೆದ 5 ವರ್ಷಗಳಲ್ಲಿ ಬೇರೆ ಸರ್ಕಾರಿ ಸ್ವಉದ್ಯೋಗ ಯೋಜನೆಯಡಿ ಸಾಲ ಇಲ್ಲ (ಪೂರ್ತಿ ತೀರಿಸಿದ ಮುದ್ರಾ ಅಥವಾ ಸ್ವನಿಧಿ ಸಾಲ ಪರವಾಗಿಲ್ಲ)',
        'पिछले 5 साल में किसी और सरकारी स्वरोज़गार योजना में कर्ज़ नहीं (पूरा चुकाया मुद्रा या स्वनिधि कर्ज़ चलेगा)',
      ),
      failReason: t(
        'Not for people who took a loan under PMEGP, a corporation or a similar scheme in the last 5 years, or who are still repaying a MUDRA or SVANidhi loan.',
        'ಕಳೆದ 5 ವರ್ಷಗಳಲ್ಲಿ PMEGP, ನಿಗಮ ಅಥವಾ ಇಂಥ ಯೋಜನೆಯಡಿ ಸಾಲ ಪಡೆದವರಿಗೆ, ಅಥವಾ ಇನ್ನೂ ಮುದ್ರಾ/ಸ್ವನಿಧಿ ಸಾಲ ಕಟ್ಟುತ್ತಿರುವವರಿಗೆ ಅಲ್ಲ.',
        'उनके लिए नहीं जिन्होंने पिछले 5 साल में PMEGP, निगम या ऐसी योजना में कर्ज़ लिया, या जो अभी मुद्रा/स्वनिधि कर्ज़ चुका रहे हैं।',
      ),
      source: {
        url: V,
        page: '27',
        quote:
          'should not have availed loans under similar credit-based schemes of Central Government or State Government for self-employment/ business development, e.g. PMEGP, PM SVANidhi, MUDRA, in the past 5 years.',
      },
      all: [
        {
          fact: 'govt_scheme_loan_5y',
          op: 'in',
          value: ['none', 'mudra_svanidhi_repaid'],
        },
      ],
    },
    {
      id: 'no_govt_job_family',
      label: t('Nobody in your family has a government job', 'ನಿಮ್ಮ ಕುಟುಂಬದಲ್ಲಿ ಯಾರೂ ಸರ್ಕಾರಿ ನೌಕರಿಯಲ್ಲಿಲ್ಲ', 'आपके परिवार में किसी की सरकारी नौकरी नहीं'),
      failReason: t(
        'People in government service and their families cannot get PM Vishwakarma.',
        'ಸರ್ಕಾರಿ ನೌಕರರು ಮತ್ತು ಅವರ ಕುಟುಂಬದವರಿಗೆ ಪಿಎಂ ವಿಶ್ವಕರ್ಮ ಸಿಗುವುದಿಲ್ಲ.',
        'सरकारी नौकरी वालों और उनके परिवार को पीएम विश्वकर्मा नहीं मिलता।',
      ),
      source: {
        url: V,
        page: '27',
        quote: 'A person in government service and his/her family members shall not be eligible under the Scheme.',
      },
      all: [{ fact: 'govt_employee_family', op: 'eq', value: false }],
    },
  ],
  documents: [
    t('Aadhaar (checked by fingerprint)', 'ಆಧಾರ್ (ಬೆರಳಚ್ಚಿನಿಂದ ಪರಿಶೀಲನೆ)', 'आधार (उँगली के निशान से जाँच)'),
    t('Mobile number', 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ', 'मोबाइल नंबर'),
    t('Bank account details', 'ಬ್ಯಾಂಕ್ ಖಾತೆ ವಿವರ', 'बैंक खाते का विवरण'),
    t('Ration card (or Aadhaar of all family members)', 'ಪಡಿತರ ಚೀಟಿ (ಅಥವಾ ಕುಟುಂಬದ ಎಲ್ಲರ ಆಧಾರ್)', 'राशन कार्ड (या परिवार के सभी लोगों का आधार)'),
  ],
  howToApply: t(
    'Register free at a Common Service Centre (CSC) with your Aadhaar. Your gram panchayat or town office checks it, then the district committee. After training you can get the loan.',
    'ನಿಮ್ಮ ಆಧಾರ್‌ನೊಂದಿಗೆ ಸಾಮಾನ್ಯ ಸೇವಾ ಕೇಂದ್ರದಲ್ಲಿ (CSC) ಉಚಿತವಾಗಿ ನೋಂದಾಯಿಸಿ. ಗ್ರಾಮ ಪಂಚಾಯಿತಿ ಅಥವಾ ಪಟ್ಟಣ ಕಚೇರಿ, ನಂತರ ಜಿಲ್ಲಾ ಸಮಿತಿ ಪರಿಶೀಲಿಸುತ್ತದೆ. ತರಬೇತಿಯ ನಂತರ ಸಾಲ ಪಡೆಯಬಹುದು.',
    'अपने आधार के साथ कॉमन सर्विस सेंटर (CSC) पर मुफ़्त पंजीकरण करें। ग्राम पंचायत या नगर कार्यालय, फिर ज़िला समिति जाँच करती है। प्रशिक्षण के बाद कर्ज़ मिल सकता है।',
  ),
  applyUrl: 'https://pmvishwakarma.gov.in/',
  window: {
    kind: 'unconfirmed',
    note: t(
      'The national target of 30 lakh registrations was reached in September 2025. Ask your CSC or District Industries Centre whether new registrations are open in Karnataka.',
      '30 ಲಕ್ಷ ನೋಂದಣಿಯ ರಾಷ್ಟ್ರೀಯ ಗುರಿ ಸೆಪ್ಟೆಂಬರ್ 2025ರಲ್ಲಿ ತಲುಪಿದೆ. ಕರ್ನಾಟಕದಲ್ಲಿ ಹೊಸ ನೋಂದಣಿ ತೆರೆದಿದೆಯೇ ಎಂದು ನಿಮ್ಮ CSC ಅಥವಾ ಜಿಲ್ಲಾ ಕೈಗಾರಿಕಾ ಕೇಂದ್ರದಲ್ಲಿ ಕೇಳಿ.',
      '30 लाख पंजीकरण का राष्ट्रीय लक्ष्य सितंबर 2025 में पूरा हो गया। कर्नाटक में नए पंजीकरण खुले हैं या नहीं, अपने CSC या ज़िला उद्योग केंद्र से पूछें।',
    ),
  },
  sources: [
    { title: 'PM Vishwakarma guidelines for implementation (v30.0)', url: V },
    {
      title: 'PM Vishwakarma FAQ',
      url: 'https://pmvishwakarma.gov.in/Home/FAQ',
    },
    {
      title: 'PIB backgrounder, 16 September 2026',
      url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2310717',
      date: '2026-09-16',
    },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'Tailor with a running business: maybe, settled by the family-trade question',
      facts: {
        business_stage: 'running',
        activity_sector: 'services',
        traditional_trade: 'tailor',
        age: 35,
        govt_scheme_loan_5y: 'none',
        govt_employee_family: false,
      },
      expect: 'maybe',
      because: ['family_trade'],
    },
    {
      name: 'Potter who learned in the family: eligible',
      facts: {
        activity_sector: 'manufacturing',
        traditional_trade: 'potter',
        family_trade: true,
        age: 45,
        govt_scheme_loan_5y: 'mudra_svanidhi_repaid',
        govt_employee_family: false,
      },
      expect: 'eligible',
    },
    {
      name: 'Still repaying a MUDRA loan: not eligible',
      facts: {
        activity_sector: 'services',
        traditional_trade: 'barber',
        family_trade: true,
        age: 30,
        govt_scheme_loan_5y: 'mudra_svanidhi_running',
        govt_employee_family: false,
      },
      expect: 'not_eligible',
      because: ['no_recent_scheme_loan'],
    },
    {
      name: 'A shop is not a listed trade',
      facts: {
        activity_sector: 'trading',
        age: 30,
        govt_scheme_loan_5y: 'none',
        govt_employee_family: false,
      },
      expect: 'not_eligible',
      because: ['hand_trade'],
    },
    {
      name: 'Family member in government service: not eligible',
      facts: {
        activity_sector: 'manufacturing',
        traditional_trade: 'carpenter',
        family_trade: true,
        age: 30,
        govt_scheme_loan_5y: 'none',
        govt_employee_family: true,
      },
      expect: 'not_eligible',
      because: ['no_govt_job_family'],
    },
  ],
};
