import type { SchemeData } from '../scheme.schema.js';
import { t } from './text.js';

const G = 'https://pmegp.msme.gov.in/Documents/UserManual/Revisedguidelines07.12.2023.pdf';

/** Rules from the PMEGP guidelines revised on 7 December 2023 (page numbers are the PDF's pages). */
export const pmegp: SchemeData = {
  id: 'pmegp',
  name: t("PMEGP (Prime Minister's Employment Generation Programme)", 'ಪಿಎಂಇಜಿಪಿ (ಪ್ರಧಾನ ಮಂತ್ರಿ ಉದ್ಯೋಗ ಸೃಜನ ಕಾರ್ಯಕ್ರಮ)', 'पीएमईजीपी (प्रधानमंत्री रोज़गार सृजन कार्यक्रम)'),
  runBy: t(
    'Ministry of MSME, through KVIC, the Karnataka Khadi and Village Industries Board and District Industries Centres',
    'ಎಂಎಸ್‌ಎಂಇ ಸಚಿವಾಲಯ, KVIC, ಕರ್ನಾಟಕ ಖಾದಿ ಮತ್ತು ಗ್ರಾಮೋದ್ಯೋಗ ಮಂಡಳಿ ಮತ್ತು ಜಿಲ್ಲಾ ಕೈಗಾರಿಕಾ ಕೇಂದ್ರಗಳ ಮೂಲಕ',
    'एमएसएमई मंत्रालय, KVIC, कर्नाटक खादी और ग्रामोद्योग बोर्ड और ज़िला उद्योग केंद्रों के ज़रिए',
  ),
  level: 'central',
  benefitType: 'subsidy',
  benefit: t(
    'A subsidy of 15–35% of the project cost on a bank loan for a new unit: 25% in a village (35% for SC, ST, OBC, minorities, women and other special categories), 15% in a town (25% for special categories). Project up to ₹50 lakh for making things, ₹20 lakh for services.',
    'ಹೊಸ ಘಟಕಕ್ಕೆ ಬ್ಯಾಂಕ್ ಸಾಲದ ಮೇಲೆ ಯೋಜನಾ ವೆಚ್ಚದ 15–35% ಸಬ್ಸಿಡಿ: ಹಳ್ಳಿಯಲ್ಲಿ 25% (SC, ST, OBC, ಅಲ್ಪಸಂಖ್ಯಾತರು, ಮಹಿಳೆಯರು ಮತ್ತು ಇತರ ವಿಶೇಷ ವರ್ಗಗಳಿಗೆ 35%), ಪಟ್ಟಣದಲ್ಲಿ 15% (ವಿಶೇಷ ವರ್ಗಗಳಿಗೆ 25%). ತಯಾರಿಕೆಗೆ ₹50 ಲಕ್ಷ, ಸೇವೆಗೆ ₹20 ಲಕ್ಷದವರೆಗಿನ ಯೋಜನೆ.',
    'नई इकाई के लिए बैंक कर्ज़ पर परियोजना लागत की 15–35% सब्सिडी: गाँव में 25% (SC, ST, OBC, अल्पसंख्यक, महिलाएँ और अन्य विशेष वर्गों के लिए 35%), शहर में 15% (विशेष वर्गों के लिए 25%)। निर्माण के लिए ₹50 लाख, सेवा के लिए ₹20 लाख तक की परियोजना।',
  ),
  maxLoan: 5_000_000,
  conditions: [
    {
      id: 'new_unit',
      label: t('It is a new business, not one already running', 'ಇದು ಹೊಸ ವ್ಯಾಪಾರ, ಈಗಾಗಲೇ ನಡೆಯುತ್ತಿರುವುದಲ್ಲ', 'यह नया कारोबार है, पहले से चल रहा नहीं'),
      failReason: t(
        'Only for new units. A business that is already running cannot get PMEGP.',
        'ಹೊಸ ಘಟಕಗಳಿಗೆ ಮಾತ್ರ. ಈಗಾಗಲೇ ನಡೆಯುತ್ತಿರುವ ವ್ಯಾಪಾರಕ್ಕೆ PMEGP ಸಿಗುವುದಿಲ್ಲ.',
        'सिर्फ़ नई इकाइयों के लिए। पहले से चल रहे कारोबार को PMEGP नहीं मिलता।',
      ),
      source: {
        url: G,
        page: '6',
        quote: 'Assistance under the scheme is available only for new projects sanctioned specifically under the PMEGP.',
      },
      all: [{ fact: 'business_stage', op: 'eq', value: 'new' }],
    },
    {
      id: 'age_18',
      label: t('You are 18 or older', 'ನಿಮಗೆ 18 ಅಥವಾ ಹೆಚ್ಚು ವರ್ಷ', 'आपकी उम्र 18 या ज़्यादा है'),
      failReason: t('You must be at least 18.', 'ಕನಿಷ್ಠ 18 ವರ್ಷ ಆಗಿರಬೇಕು.', 'उम्र कम से कम 18 साल होनी चाहिए।'),
      source: {
        url: G,
        page: '5',
        quote: 'Any individual, above 18 years of age',
      },
      all: [{ fact: 'age', op: 'gte', value: 18 }],
    },
    {
      id: 'activity_allowed',
      label: t(
        'The work is making things, a service, or dairy, poultry, fish or bees',
        'ಕೆಲಸ ತಯಾರಿಕೆ, ಸೇವೆ, ಅಥವಾ ಹೈನು, ಕೋಳಿ, ಮೀನು, ಜೇನು',
        'काम निर्माण, सेवा, या डेयरी, मुर्गी, मछली, मधुमक्खी है',
      ),
      failReason: t(
        'Not for growing crops, and in Karnataka not for a plain shop or street vending (only shops that also make or service things, or sell Khadi products).',
        'ಬೆಳೆ ಬೆಳೆಯಲು ಅಲ್ಲ, ಮತ್ತು ಕರ್ನಾಟಕದಲ್ಲಿ ಸಾಮಾನ್ಯ ಅಂಗಡಿ ಅಥವಾ ಬೀದಿ ವ್ಯಾಪಾರಕ್ಕೆ ಅಲ್ಲ (ತಯಾರಿಕೆ/ಸೇವೆ ಇರುವ ಅಥವಾ ಖಾದಿ ಉತ್ಪನ್ನ ಮಾರುವ ಅಂಗಡಿಗೆ ಮಾತ್ರ).',
        'फ़सल उगाने के लिए नहीं, और कर्नाटक में सादी दुकान या रेहड़ी के लिए नहीं (सिर्फ़ वह दुकान जो साथ में बनाती/सेवा देती हो, या खादी सामान बेचती हो)।',
      ),
      source: {
        url: G,
        page: '6',
        quote: 'Business / Trading activities in the form of sales outlets may be permitted in NER, Left wing Extremism (LWE)-affected districts and A & N Islands.',
      },
      all: [
        {
          fact: 'activity_sector',
          op: 'in',
          value: ['manufacturing', 'services', 'agri_allied'],
        },
      ],
    },
    {
      id: 'no_earlier_subsidy',
      label: t('The business has not had a government subsidy before', 'ವ್ಯಾಪಾರಕ್ಕೆ ಹಿಂದೆ ಸರ್ಕಾರಿ ಸಬ್ಸಿಡಿ ಸಿಕ್ಕಿಲ್ಲ', 'कारोबार को पहले सरकारी सब्सिडी नहीं मिली'),
      failReason: t(
        'Units that already got a government subsidy under another scheme cannot get PMEGP.',
        'ಬೇರೆ ಯೋಜನೆಯಡಿ ಈಗಾಗಲೇ ಸರ್ಕಾರಿ ಸಬ್ಸಿಡಿ ಪಡೆದ ಘಟಕಗಳಿಗೆ PMEGP ಸಿಗುವುದಿಲ್ಲ.',
        'जिन इकाइयों को किसी और योजना में सरकारी सब्सिडी मिल चुकी है, उन्हें PMEGP नहीं मिलता।',
      ),
      source: {
        url: G,
        page: '6',
        quote: 'the units that have already availed Government Subsidy under any other scheme of Government of India or State Government are not eligible.',
      },
      all: [{ fact: 'got_govt_subsidy_before', op: 'eq', value: false }],
    },
    {
      id: 'max_cost_manufacturing',
      label: t('Up to ₹50 lakh for making things', 'ತಯಾರಿಕೆಗೆ ₹50 ಲಕ್ಷದವರೆಗೆ', 'निर्माण के लिए ₹50 लाख तक'),
      failReason: t('The subsidy covers projects up to ₹50 lakh for making things.', 'ತಯಾರಿಕೆಯಲ್ಲಿ ₹50 ಲಕ್ಷದವರೆಗಿನ ಯೋಜನೆಗೆ ಮಾತ್ರ ಸಬ್ಸಿಡಿ.', 'निर्माण में ₹50 लाख तक की परियोजना पर ही सब्सिडी।'),
      source: {
        url: G,
        page: '5',
        quote: 'The maximum cost of the project/unit admissible for Margin Money subsidy under Manufacturing sector is Rs. 50 lakhs.',
      },
      when: [{ fact: 'activity_sector', op: 'eq', value: 'manufacturing' }],
      all: [{ fact: 'loan_amount', op: 'lte', value: 5_000_000 }],
    },
    {
      id: 'max_cost_service',
      label: t('Up to ₹20 lakh for services', 'ಸೇವೆಗೆ ₹20 ಲಕ್ಷದವರೆಗೆ', 'सेवा के लिए ₹20 लाख तक'),
      failReason: t('The subsidy covers projects up to ₹20 lakh for services.', 'ಸೇವೆಯಲ್ಲಿ ₹20 ಲಕ್ಷದವರೆಗಿನ ಯೋಜನೆಗೆ ಮಾತ್ರ ಸಬ್ಸಿಡಿ.', 'सेवा में ₹20 लाख तक की परियोजना पर ही सब्सिडी।'),
      source: {
        url: G,
        page: '5',
        quote: 'The maximum cost of the project/unit admissible for Margin Money subsidy under Business/Service sector is Rs. 20 lakhs.',
      },
      when: [
        {
          fact: 'activity_sector',
          op: 'in',
          value: ['services', 'agri_allied'],
        },
      ],
      all: [{ fact: 'loan_amount', op: 'lte', value: 2_000_000 }],
    },
    {
      id: 'education_manufacturing',
      label: t('For more than ₹10 lakh in making things: passed 8th class', 'ತಯಾರಿಕೆಯಲ್ಲಿ ₹10 ಲಕ್ಷಕ್ಕಿಂತ ಹೆಚ್ಚಿಗೆ: 8ನೇ ತರಗತಿ ಪಾಸ್', 'निर्माण में ₹10 लाख से ज़्यादा के लिए: 8वीं पास'),
      failReason: t(
        'For a project above ₹10 lakh in making things you must have passed 8th class.',
        'ತಯಾರಿಕೆಯಲ್ಲಿ ₹10 ಲಕ್ಷಕ್ಕಿಂತ ಹೆಚ್ಚಿನ ಯೋಜನೆಗೆ 8ನೇ ತರಗತಿ ಪಾಸ್ ಆಗಿರಬೇಕು.',
        'निर्माण में ₹10 लाख से ज़्यादा की परियोजना के लिए 8वीं पास होना ज़रूरी है।',
      ),
      source: {
        url: G,
        page: '6',
        quote:
          'For setting up of project costing above Rs.10 lakh in the Manufacturing sector and above Rs. 5 lakh in the Business /Service sector, the beneficiaries should possess at least VIII standard pass educational qualification.',
      },
      when: [
        { fact: 'activity_sector', op: 'eq', value: 'manufacturing' },
        { fact: 'loan_amount', op: 'gt', value: 1_000_000 },
      ],
      all: [{ fact: 'education', op: 'in', value: ['8th', '10th', '12th'] }],
    },
    {
      id: 'education_service',
      label: t('For more than ₹5 lakh in services: passed 8th class', 'ಸೇವೆಯಲ್ಲಿ ₹5 ಲಕ್ಷಕ್ಕಿಂತ ಹೆಚ್ಚಿಗೆ: 8ನೇ ತರಗತಿ ಪಾಸ್', 'सेवा में ₹5 लाख से ज़्यादा के लिए: 8वीं पास'),
      failReason: t(
        'For a project above ₹5 lakh in services you must have passed 8th class.',
        'ಸೇವೆಯಲ್ಲಿ ₹5 ಲಕ್ಷಕ್ಕಿಂತ ಹೆಚ್ಚಿನ ಯೋಜನೆಗೆ 8ನೇ ತರಗತಿ ಪಾಸ್ ಆಗಿರಬೇಕು.',
        'सेवा में ₹5 लाख से ज़्यादा की परियोजना के लिए 8वीं पास होना ज़रूरी है।',
      ),
      source: {
        url: G,
        page: '6',
        quote:
          'For setting up of project costing above Rs.10 lakh in the Manufacturing sector and above Rs. 5 lakh in the Business /Service sector, the beneficiaries should possess at least VIII standard pass educational qualification.',
      },
      when: [
        {
          fact: 'activity_sector',
          op: 'in',
          value: ['services', 'agri_allied'],
        },
        { fact: 'loan_amount', op: 'gt', value: 500_000 },
      ],
      all: [{ fact: 'education', op: 'in', value: ['8th', '10th', '12th'] }],
    },
  ],
  documents: [
    t('Aadhaar', 'ಆಧಾರ್', 'आधार'),
    t('Photo', 'ಭಾವಚಿತ್ರ', 'फ़ोटो'),
    t('Project report', 'ಯೋಜನಾ ವರದಿ', 'परियोजना रिपोर्ट'),
    t('Caste or special category certificate, if any', 'ಜಾತಿ ಅಥವಾ ವಿಶೇಷ ವರ್ಗ ಪ್ರಮಾಣಪತ್ರ, ಇದ್ದರೆ', 'जाति या विशेष वर्ग प्रमाणपत्र, अगर हो'),
    t('Rural area certificate (for the village rate)', 'ಗ್ರಾಮೀಣ ಪ್ರದೇಶ ಪ್ರಮಾಣಪತ್ರ (ಹಳ್ಳಿ ದರಕ್ಕೆ)', 'ग्रामीण क्षेत्र प्रमाणपत्र (गाँव की दर के लिए)'),
    t('Education or training certificate', 'ಶಿಕ್ಷಣ ಅಥವಾ ತರಬೇತಿ ಪ್ರಮಾಣಪತ್ರ', 'शिक्षा या प्रशिक्षण प्रमाणपत्र'),
  ],
  howToApply: t(
    'Apply online on the PMEGP portal and choose KVIC, KVIB or the District Industries Centre. After the bank sanctions the loan you do a short training (not needed up to ₹2 lakh) and put in 10% yourself (5% for special categories).',
    'PMEGP ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಆನ್‌ಲೈನ್ ಅರ್ಜಿ ಹಾಕಿ, KVIC, KVIB ಅಥವಾ ಜಿಲ್ಲಾ ಕೈಗಾರಿಕಾ ಕೇಂದ್ರ ಆಯ್ಕೆಮಾಡಿ. ಬ್ಯಾಂಕ್ ಸಾಲ ಮಂಜೂರು ಮಾಡಿದ ಮೇಲೆ ಸಣ್ಣ ತರಬೇತಿ (₹2 ಲಕ್ಷದವರೆಗೆ ಬೇಕಿಲ್ಲ) ಮತ್ತು ನಿಮ್ಮ ಪಾಲು 10% (ವಿಶೇಷ ವರ್ಗಗಳಿಗೆ 5%).',
    'PMEGP पोर्टल पर ऑनलाइन आवेदन करें और KVIC, KVIB या ज़िला उद्योग केंद्र चुनें। बैंक के कर्ज़ मंज़ूर करने के बाद छोटा प्रशिक्षण (₹2 लाख तक ज़रूरी नहीं) और अपना हिस्सा 10% (विशेष वर्गों के लिए 5%)।',
  ),
  applyUrl: 'https://pmegp.msme.gov.in/',
  window: {
    kind: 'paused',
    note: t(
      'Not taking new applications now: the portal says it will reopen once the scheme is renewed with revised rules. The rules may change then.',
      'ಈಗ ಹೊಸ ಅರ್ಜಿ ಸ್ವೀಕರಿಸುತ್ತಿಲ್ಲ: ಯೋಜನೆ ಹೊಸ ನಿಯಮಗಳೊಂದಿಗೆ ಮುಂದುವರಿದ ಮೇಲೆ ಮತ್ತೆ ತೆರೆಯುತ್ತದೆ ಎಂದು ಪೋರ್ಟಲ್ ಹೇಳುತ್ತದೆ. ಆಗ ನಿಯಮಗಳು ಬದಲಾಗಬಹುದು.',
      'अभी नए आवेदन नहीं लिए जा रहे: पोर्टल कहता है कि योजना नए नियमों के साथ आगे बढ़ने पर फिर खुलेगा। तब नियम बदल सकते हैं।',
    ),
  },
  sources: [
    {
      title: 'PMEGP revised guidelines, OM of 7 December 2023',
      url: G,
      date: '2023-12-07',
    },
    {
      title: 'PMEGP portal (notice: fresh applications unavailable)',
      url: 'https://pmegp.msme.gov.in/',
      date: '2026-12-07',
    },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'Running tailoring business is not eligible: only new units',
      facts: {
        business_stage: 'running',
        activity_sector: 'services',
        age: 35,
        loan_amount: 50_000,
      },
      expect: 'not_eligible',
      because: ['new_unit'],
    },
    {
      name: 'New dairy unit, ₹3 lakh, no subsidy before: eligible',
      facts: {
        business_stage: 'new',
        activity_sector: 'agri_allied',
        age: 30,
        loan_amount: 300_000,
        got_govt_subsidy_before: false,
      },
      expect: 'eligible',
    },
    {
      name: 'New service unit above ₹5 lakh needs the education answer',
      facts: {
        business_stage: 'new',
        activity_sector: 'services',
        age: 30,
        loan_amount: 800_000,
        got_govt_subsidy_before: false,
      },
      expect: 'maybe',
      because: ['education_service'],
    },
    {
      name: 'New manufacturing unit of ₹15 lakh, below 8th class: not eligible',
      facts: {
        business_stage: 'new',
        activity_sector: 'manufacturing',
        age: 40,
        loan_amount: 1_500_000,
        got_govt_subsidy_before: false,
        education: 'below_8',
      },
      expect: 'not_eligible',
      because: ['education_manufacturing'],
    },
    {
      name: 'A new grocery shop is not eligible in Karnataka',
      facts: {
        business_stage: 'new',
        activity_sector: 'trading',
        age: 25,
        loan_amount: 200_000,
        got_govt_subsidy_before: false,
      },
      expect: 'not_eligible',
      because: ['activity_allowed'],
    },
    {
      name: 'Service project of ₹25 lakh is above the limit',
      facts: {
        business_stage: 'new',
        activity_sector: 'services',
        age: 30,
        loan_amount: 2_500_000,
        got_govt_subsidy_before: false,
        education: '12th',
      },
      expect: 'not_eligible',
      because: ['max_cost_service'],
    },
  ],
};
