import type { SchemeData } from '../scheme.schema.js';
import { t } from './text.js';

/** Conditions from the ADCL scheme pages (Kannada). The 2026-27 call is a poster image on the homepage. */
const DIRECT = 'https://adcl.karnataka.gov.in/23/self-employment-scheme-%28direct-loan%29/kn';
const ENTREPRENEURSHIP = 'https://adcl.karnataka.gov.in/24/industrial-service-business-/kn';
const POSTER = 'https://adcl.karnataka.gov.in/uploads/media_to_upload1793181082.jpg';
const EXTENSION_NEWS = 'https://suddione.com/attention-people-of-the-state-the-application-submission-period-for-various-welfare-schemes-has-been-extended/';

export const adcl: SchemeData = {
  id: 'adcl-self-employment',
  name: t(
    'Ambedkar corporation self-employment schemes (SC)',
    'ಅಂಬೇಡ್ಕರ್ ನಿಗಮದ ಸ್ವಯಂ ಉದ್ಯೋಗ ಯೋಜನೆಗಳು (ಪ.ಜಾ)',
    'अंबेडकर निगम की स्वरोज़गार योजनाएँ (SC)',
  ),
  runBy: t(
    'Dr. B.R. Ambedkar Development Corporation (Social Welfare Department, Karnataka)',
    'ಡಾ. ಬಿ.ಆರ್. ಅಂಬೇಡ್ಕರ್ ಅಭಿವೃದ್ಧಿ ನಿಗಮ (ಸಮಾಜ ಕಲ್ಯಾಣ ಇಲಾಖೆ, ಕರ್ನಾಟಕ)',
    'डॉ. बी.आर. अंबेडकर विकास निगम (समाज कल्याण विभाग, कर्नाटक)',
  ),
  level: 'karnataka',
  benefitType: 'subsidy',
  benefit: t(
    'Direct loan: a ₹1 lakh unit, of which ₹50,000 is a subsidy and ₹50,000 a loan at 4%. Or, with a bank loan: a subsidy of 70% of the unit cost, up to ₹2 lakh (dairy: 50%, up to ₹1.25 lakh). Vehicles are under Swavalambi Sarathi.',
    'ನೇರ ಸಾಲ: ₹1 ಲಕ್ಷದ ಘಟಕ, ಅದರಲ್ಲಿ ₹50,000 ಸಹಾಯಧನ ಮತ್ತು ₹50,000 ಶೇ.4ರ ಬಡ್ಡಿಯ ಸಾಲ. ಅಥವಾ, ಬ್ಯಾಂಕ್ ಸಾಲದೊಂದಿಗೆ: ಘಟಕ ವೆಚ್ಚದ ಶೇ.70 ಸಹಾಯಧನ, ಗರಿಷ್ಠ ₹2 ಲಕ್ಷ (ಹೈನುಗಾರಿಕೆ: ಶೇ.50, ಗರಿಷ್ಠ ₹1.25 ಲಕ್ಷ). ವಾಹನಗಳು ಸ್ವಾವಲಂಬಿ ಸಾರಥಿಯಡಿ.',
    'सीधा कर्ज़: ₹1 लाख की इकाई, जिसमें ₹50,000 सब्सिडी और ₹50,000 का 4% ब्याज वाला कर्ज़। या, बैंक कर्ज़ के साथ: इकाई लागत की 70% सब्सिडी, ₹2 लाख तक (डेयरी: 50%, ₹1.25 लाख तक)। गाड़ियाँ स्वावलंबी सारथी में हैं।',
  ),
  conditions: [
    {
      id: 'sc',
      label: t('You belong to a Scheduled Caste', 'ನೀವು ಪರಿಶಿಷ್ಟ ಜಾತಿಗೆ ಸೇರಿದವರು', 'आप अनुसूचित जाति से हैं'),
      failReason: t('Only for Scheduled Castes.', 'ಪರಿಶಿಷ್ಟ ಜಾತಿಯವರಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ अनुसूचित जाति के लिए।'),
      source: { url: ENTREPRENEURSHIP, quote: 'ಅರ್ಜಿದಾರರು ಪರಿಶಿಷ್ಟ ಜಾತಿಗೆ ಸೇರಿದವರಾಗಿರಬೇಕು.' },
      all: [{ fact: 'social_category', op: 'eq', value: 'sc' }],
    },
    {
      id: 'karnataka',
      label: t('You live in Karnataka', 'ನೀವು ಕರ್ನಾಟಕದಲ್ಲಿ ವಾಸಿಸುತ್ತೀರಿ', 'आप कर्नाटक में रहते हैं'),
      failReason: t('Only for residents of Karnataka.', 'ಕರ್ನಾಟಕದ ನಿವಾಸಿಗಳಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ कर्नाटक के निवासियों के लिए।'),
      source: { url: ENTREPRENEURSHIP, quote: 'ಕರ್ನಾಟಕ ರಾಜ್ಯದ ನಿವಾಸಿಯಾಗಿರಬೇಕು.' },
      all: [{ fact: 'district', op: 'neq', value: 'outside_karnataka' }],
    },
    {
      id: 'age_21_60',
      label: t('You are between 21 and 60', 'ನಿಮಗೆ 21 ರಿಂದ 60 ವರ್ಷ', 'आपकी उम्र 21 से 60 साल है'),
      failReason: t('Only for ages 21 to 60.', '21 ರಿಂದ 60 ವರ್ಷದವರಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ 21 से 60 साल की उम्र के लिए।'),
      source: { url: ENTREPRENEURSHIP, quote: 'ಅರ್ಜಿದಾರರು 21 ವರ್ಷದಿಂದ 60 ವರ್ಷದಯೊಳಗಿರಬೇಕು.' },
      all: [
        { fact: 'age', op: 'gte', value: 21 },
        { fact: 'age', op: 'lte', value: 60 },
      ],
    },
    {
      id: 'income_rural',
      label: t('Village: family income ₹1.5 lakh a year or less', 'ಹಳ್ಳಿ: ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ₹1.5 ಲಕ್ಷ ಅಥವಾ ಕಡಿಮೆ', 'गाँव: परिवार की सालाना आमदनी ₹1.5 लाख या कम'),
      failReason: t('In villages the family income limit is ₹1.5 lakh a year.', 'ಹಳ್ಳಿಗಳಲ್ಲಿ ಕುಟುಂಬದ ಆದಾಯ ಮಿತಿ ವರ್ಷಕ್ಕೆ ₹1.5 ಲಕ್ಷ.', 'गाँवों में परिवार की आमदनी की सीमा ₹1.5 लाख सालाना है।'),
      source: {
        url: ENTREPRENEURSHIP,
        quote: 'ಅರ್ಜಿದಾರರ ಕುಟುಂಬದ ವಾರ್ಷಿಕ ವರಮಾನವು ರೂ.1,50,೦೦೦/-ಗ್ರಾಮೀಣ ಹಾಗೂ ರೂ.2,೦೦,೦೦೦/- ನಗರ ಪ್ರದೇಶದವರಿಗೆ ಮಿತಿಯೊಳಗಿರಬೇಕು.',
      },
      when: [{ fact: 'area', op: 'eq', value: 'rural' }],
      all: [{ fact: 'family_income', op: 'lte', value: 150_000 }],
    },
    {
      id: 'income_urban',
      label: t('Town: family income ₹2 lakh a year or less', 'ಪಟ್ಟಣ: ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ₹2 ಲಕ್ಷ ಅಥವಾ ಕಡಿಮೆ', 'शहर: परिवार की सालाना आमदनी ₹2 लाख या कम'),
      failReason: t('In towns the family income limit is ₹2 lakh a year.', 'ಪಟ್ಟಣಗಳಲ್ಲಿ ಕುಟುಂಬದ ಆದಾಯ ಮಿತಿ ವರ್ಷಕ್ಕೆ ₹2 ಲಕ್ಷ.', 'शहरों में परिवार की आमदनी की सीमा ₹2 लाख सालाना है।'),
      source: {
        url: ENTREPRENEURSHIP,
        quote: 'ಅರ್ಜಿದಾರರ ಕುಟುಂಬದ ವಾರ್ಷಿಕ ವರಮಾನವು ರೂ.1,50,೦೦೦/-ಗ್ರಾಮೀಣ ಹಾಗೂ ರೂ.2,೦೦,೦೦೦/- ನಗರ ಪ್ರದೇಶದವರಿಗೆ ಮಿತಿಯೊಳಗಿರಬೇಕು.',
      },
      when: [{ fact: 'area', op: 'eq', value: 'urban' }],
      all: [{ fact: 'family_income', op: 'lte', value: 200_000 }],
    },
  ],
  documents: [
    t('Aadhaar, linked to your mobile and an active bank account', 'ಮೊಬೈಲ್ ಮತ್ತು ಚಾಲ್ತಿ ಬ್ಯಾಂಕ್ ಖಾತೆಗೆ ಜೋಡಿಸಿದ ಆಧಾರ್', 'मोबाइल और चालू बैंक खाते से जुड़ा आधार'),
    t('Caste and income certificates (RD number)', 'ಜಾತಿ ಮತ್ತು ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ (ಆರ್‌ಡಿ ಸಂಖ್ಯೆ)', 'जाति और आय प्रमाणपत्र (आरडी नंबर)'),
    t('Bank passbook', 'ಬ್ಯಾಂಕ್ ಪಾಸ್‌ಬುಕ್', 'बैंक पासबुक'),
    t('Proof that you have space to set up the unit', 'ಘಟಕ ಸ್ಥಾಪಿಸಲು ಸ್ಥಳಾವಕಾಶವಿರುವ ಪುರಾವೆ', 'इकाई लगाने के लिए जगह होने का सबूत'),
  ],
  howToApply: t(
    'Apply online on Seva Sindhu (or at Grama One, Karnataka One or Bengaluru One) when the yearly call is open. A selection committee chooses the beneficiaries. If you applied online in 2023-24, 2024-25 or 2025-26, you need not apply again. Help: Kalyana Mitra 9482-300-400.',
    'ವಾರ್ಷಿಕ ಅರ್ಜಿ ಆಹ್ವಾನ ತೆರೆದಿರುವಾಗ ಸೇವಾ ಸಿಂಧುವಿನಲ್ಲಿ (ಅಥವಾ ಗ್ರಾಮ ಒನ್, ಕರ್ನಾಟಕ ಒನ್, ಬೆಂಗಳೂರು ಒನ್‌ನಲ್ಲಿ) ಅರ್ಜಿ ಸಲ್ಲಿಸಿ. ಆಯ್ಕೆ ಸಮಿತಿ ಫಲಾನುಭವಿಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡುತ್ತದೆ. 2023-24, 2024-25 ಅಥವಾ 2025-26ರಲ್ಲಿ ಆನ್‌ಲೈನ್ ಅರ್ಜಿ ಹಾಕಿದ್ದರೆ ಮತ್ತೆ ಹಾಕಬೇಕಿಲ್ಲ. ಸಹಾಯ: ಕಲ್ಯಾಣ ಮಿತ್ರ 9482-300-400.',
    'जब सालाना आवेदन खुला हो, सेवा सिंधु पर (या ग्राम वन, कर्नाटक वन, बेंगलुरु वन पर) ऑनलाइन आवेदन करें। चयन समिति लाभार्थी चुनती है। अगर 2023-24, 2024-25 या 2025-26 में ऑनलाइन आवेदन किया था तो फिर से ज़रूरी नहीं। मदद: कल्याण मित्र 9482-300-400।',
  ),
  applyUrl: 'https://sevasindhu.karnataka.gov.in/',
  window: {
    kind: 'unconfirmed',
    note: t(
      'The 2026-27 call gave 30 November 2026 as the last date. News reports say it was extended to 15 December 2026, but the corporation has not posted this. Check on Seva Sindhu or at the district office now.',
      '2026-27ರ ಅರ್ಜಿ ಆಹ್ವಾನದಲ್ಲಿ ಕೊನೆಯ ದಿನಾಂಕ 30 ನವೆಂಬರ್ 2026. ಇದನ್ನು 15 ಡಿಸೆಂಬರ್ 2026ರವರೆಗೆ ವಿಸ್ತರಿಸಲಾಗಿದೆ ಎಂದು ಸುದ್ದಿಗಳು ಹೇಳುತ್ತವೆ, ಆದರೆ ನಿಗಮ ಇದನ್ನು ಪ್ರಕಟಿಸಿಲ್ಲ. ಈಗಲೇ ಸೇವಾ ಸಿಂಧು ಅಥವಾ ಜಿಲ್ಲಾ ಕಚೇರಿಯಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.',
      '2026-27 के आवेदन में आख़िरी तारीख़ 30 नवंबर 2026 थी। ख़बरों के मुताबिक़ इसे 15 दिसंबर 2026 तक बढ़ाया गया है, पर निगम ने यह नहीं छापा। अभी सेवा सिंधु या ज़िला दफ़्तर में पता करें।',
    ),
  },
  sources: [
    { title: 'ADCL: self-employment direct loan (Kannada)', url: DIRECT },
    { title: 'ADCL: entrepreneurship development scheme and conditions (Kannada)', url: ENTREPRENEURSHIP },
    { title: 'ADCL 2026-27 call for applications (poster image)', url: POSTER, date: '2026-10-28' },
    { title: 'Extension to 15 December 2026 (news report, suddione.com, not a government source)', url: EXTENSION_NEWS, date: '2026-12-06' },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'SC woman vendor in Mysuru town with ₹1.8 lakh family income: eligible',
      facts: { social_category: 'sc', district: 'mysuru', area: 'urban', age: 34, family_income: 180_000 },
      expect: 'eligible',
    },
    {
      name: 'Same income in a village: not eligible',
      facts: { social_category: 'sc', district: 'mysuru', area: 'rural', age: 34, family_income: 180_000 },
      expect: 'not_eligible',
      because: ['income_rural'],
    },
    {
      name: 'SC applicant, income not asked yet: maybe',
      facts: { social_category: 'sc', district: 'kolar', area: 'rural', age: 40 },
      expect: 'maybe',
      because: ['income_rural'],
    },
    {
      name: 'General category: not eligible',
      facts: { social_category: 'general', district: 'kolar', area: 'rural', age: 35 },
      expect: 'not_eligible',
      because: ['sc'],
    },
  ],
};
