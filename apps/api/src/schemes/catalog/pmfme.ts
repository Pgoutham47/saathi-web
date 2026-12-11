import type { SchemeData } from '../scheme.schema.js';
import { t } from './text.js';

/** Rules from the PMFME guidelines (June 2020, clause 4.2 on PDF page 7) and the MoFPI scheme page. */
const G = 'https://www.mofpi.gov.in/api/documents/file/pmfme_guidelines_english-2.pdf';
const PAGE = 'https://www.mofpi.gov.in/schemes/pmfme';
const EXTENSION = 'https://www.pib.gov.in/newsite/erelcontent.aspx?relid=289140';
const PIB_2025 = 'https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/sep/doc202592626401.pdf';

export const pmfme: SchemeData = {
  id: 'pmfme',
  name: t('PMFME (food processing units)', 'ಪಿಎಂಎಫ್‌ಎಂಇ (ಆಹಾರ ಸಂಸ್ಕರಣಾ ಘಟಕಗಳು)', 'पीएमएफ़एमई (खाद्य प्रसंस्करण इकाइयाँ)'),
  runBy: t(
    'Ministry of Food Processing Industries, with the Karnataka state nodal agency and banks',
    'ಆಹಾರ ಸಂಸ್ಕರಣಾ ಕೈಗಾರಿಕೆಗಳ ಸಚಿವಾಲಯ, ಕರ್ನಾಟಕದ ರಾಜ್ಯ ನೋಡಲ್ ಸಂಸ್ಥೆ ಮತ್ತು ಬ್ಯಾಂಕ್‌ಗಳೊಂದಿಗೆ',
    'खाद्य प्रसंस्करण उद्योग मंत्रालय, कर्नाटक की राज्य नोडल एजेंसी और बैंकों के साथ',
  ),
  level: 'central',
  benefitType: 'subsidy',
  benefit: t(
    'A subsidy of 35% of the cost of machines and work-shed building, up to ₹10 lakh, on a bank loan. You put in at least 10%. No subsidy on land, rent or working capital. SHG members in food processing can also get up to ₹40,000 seed capital through their federation.',
    'ಯಂತ್ರಗಳು ಮತ್ತು ಕಾರ್ಯಾಗಾರ ಕಟ್ಟಡದ ವೆಚ್ಚದ ಶೇ.35 ಸಹಾಯಧನ, ಗರಿಷ್ಠ ₹10 ಲಕ್ಷ, ಬ್ಯಾಂಕ್ ಸಾಲದ ಮೇಲೆ. ನೀವು ಕನಿಷ್ಠ ಶೇ.10 ಹಾಕಬೇಕು. ಭೂಮಿ, ಬಾಡಿಗೆ ಅಥವಾ ದುಡಿಮೆ ಬಂಡವಾಳಕ್ಕೆ ಸಹಾಯಧನ ಇಲ್ಲ. ಆಹಾರ ಸಂಸ್ಕರಣೆಯಲ್ಲಿರುವ ಸ್ವಸಹಾಯ ಸಂಘದ ಸದಸ್ಯರು ತಮ್ಮ ಒಕ್ಕೂಟದ ಮೂಲಕ ₹40,000ವರೆಗೆ ಬೀಜ ಬಂಡವಾಳ ಪಡೆಯಬಹುದು.',
    'मशीनों और वर्कशेड बनाने की लागत की 35% सब्सिडी, ₹10 लाख तक, बैंक कर्ज़ पर। आपको कम से कम 10% लगाना होगा। ज़मीन, किराया या चालू पूँजी पर सब्सिडी नहीं। खाद्य प्रसंस्करण में लगी SHG सदस्य अपने फ़ेडरेशन से ₹40,000 तक सीड कैपिटल पा सकती हैं।',
  ),
  conditions: [
    {
      id: 'food_processing',
      label: t('Your business makes or processes food', 'ನಿಮ್ಮ ವ್ಯಾಪಾರ ಆಹಾರ ತಯಾರಿಸುತ್ತದೆ ಅಥವಾ ಸಂಸ್ಕರಿಸುತ್ತದೆ', 'आपका कारोबार खाने की चीज़ें बनाता या प्रोसेस करता है'),
      failReason: t('Only for food processing units.', 'ಆಹಾರ ಸಂಸ್ಕರಣಾ ಘಟಕಗಳಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ खाद्य प्रसंस्करण इकाइयों के लिए।'),
      source: { url: G, page: '7', quote: 'Existing micro food processing units in operations;' },
      // Food processing is making things (or dairy, fish…), so a shop, service or crop farm fails here
      // without being asked the food questions.
      all: [
        { fact: 'activity_sector', op: 'in', value: ['manufacturing', 'agri_allied'] },
        { fact: 'food_processing', op: 'eq', value: true },
      ],
    },
    {
      id: 'under_10_workers',
      label: t('Fewer than 10 people work for you', 'ನಿಮ್ಮಲ್ಲಿ 10ಕ್ಕಿಂತ ಕಡಿಮೆ ಜನ ಕೆಲಸ ಮಾಡುತ್ತಾರೆ', 'आपके यहाँ 10 से कम लोग काम करते हैं'),
      failReason: t('Only for micro units with fewer than 10 workers.', '10ಕ್ಕಿಂತ ಕಡಿಮೆ ಕೆಲಸಗಾರರಿರುವ ಕಿರು ಘಟಕಗಳಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ 10 से कम कामगारों वाली सूक्ष्म इकाइयों के लिए।'),
      source: { url: G, page: '7', quote: 'The enterprise should be unincorporated and should employ less than 10 workers;' },
      all: [{ fact: 'workers', op: 'lt', value: 10 }],
    },
    {
      id: 'age_18',
      label: t('You are 18 or older', 'ನಿಮಗೆ 18 ಅಥವಾ ಹೆಚ್ಚು ವರ್ಷ', 'आपकी उम्र 18 या ज़्यादा है'),
      failReason: t('Only for applicants above 18.', '18 ವರ್ಷ ಮೇಲ್ಪಟ್ಟವರಿಗೆ ಮಾತ್ರ.', 'सिर्फ़ 18 साल से ऊपर के लिए।'),
      source: {
        url: G,
        page: '7',
        quote: 'The applicant should be above 18 years of age and should possess at least VIII standard pass educational qualification;',
      },
      all: [{ fact: 'age', op: 'gte', value: 18 }],
    },
    {
      id: 'eighth_pass',
      label: t('You passed 8th class', 'ನೀವು 8ನೇ ತರಗತಿ ಪಾಸಾಗಿದ್ದೀರಿ', 'आपने 8वीं पास की है'),
      failReason: t('You need to have passed at least 8th class.', 'ಕನಿಷ್ಠ 8ನೇ ತರಗತಿ ಪಾಸಾಗಿರಬೇಕು.', 'कम से कम 8वीं पास होना ज़रूरी है।'),
      source: {
        url: G,
        page: '7',
        quote: 'The applicant should be above 18 years of age and should possess at least VIII standard pass educational qualification;',
      },
      all: [{ fact: 'education', op: 'in', value: ['8th', '10th', '12th'] }],
    },
    {
      id: 'one_per_family',
      label: t('Nobody else in your family got PMFME', 'ನಿಮ್ಮ ಕುಟುಂಬದಲ್ಲಿ ಬೇರೆ ಯಾರೂ PMFME ಪಡೆದಿಲ್ಲ', 'आपके परिवार में किसी और को PMFME नहीं मिला'),
      failReason: t(
        'Only one person per family (you, your spouse and children).',
        'ಒಂದು ಕುಟುಂಬದಲ್ಲಿ (ನೀವು, ಸಂಗಾತಿ ಮತ್ತು ಮಕ್ಕಳು) ಒಬ್ಬರಿಗೆ ಮಾತ್ರ.',
        'एक परिवार (आप, पति/पत्नी और बच्चे) में सिर्फ़ एक व्यक्ति को।',
      ),
      source: {
        url: G,
        page: '7',
        quote: 'Only one person from one family would be eligible for obtaining financial assistance. The “family” for this purpose would include self, spouse and children;',
      },
      all: [{ fact: 'family_got_pmfme', op: 'eq', value: false }],
    },
    {
      id: 'machines_or_shed',
      label: t(
        'The money is for machines, a work-shed or starting or growing the unit',
        'ಹಣ ಯಂತ್ರಗಳು, ಕಾರ್ಯಾಗಾರ ಅಥವಾ ಘಟಕ ಶುರು/ವಿಸ್ತರಣೆಗೆ',
        'पैसा मशीनों, वर्कशेड या इकाई शुरू करने/बढ़ाने के लिए है',
      ),
      failReason: t(
        'The subsidy is only on machines and work-shed building, not on stock, vehicles or old loans.',
        'ಸಹಾಯಧನ ಯಂತ್ರಗಳು ಮತ್ತು ಕಾರ್ಯಾಗಾರ ಕಟ್ಟಡಕ್ಕೆ ಮಾತ್ರ, ಸರಕು, ವಾಹನ ಅಥವಾ ಹಳೆಯ ಸಾಲಕ್ಕೆ ಅಲ್ಲ.',
        'सब्सिडी सिर्फ़ मशीनों और वर्कशेड पर है, माल, गाड़ी या पुराने कर्ज़ पर नहीं।',
      ),
      source: {
        url: PAGE,
        quote:
          'Eligible project cost comprises cost of plant and machinery and technical civil work but excludes cost of land/rental or lease work shed.',
      },
      all: [{ fact: 'loan_purpose', op: 'in', value: ['start', 'machines', 'expand'] }],
    },
    {
      id: 'new_unit_odop',
      label: t(
        "A new unit makes your district's ODOP product",
        'ಹೊಸ ಘಟಕ ನಿಮ್ಮ ಜಿಲ್ಲೆಯ ODOP ಉತ್ಪನ್ನವನ್ನು ತಯಾರಿಸುತ್ತದೆ',
        'नई इकाई आपके ज़िले का ODOP उत्पाद बनाती है',
      ),
      failReason: t(
        "New units are supported only for the district's 'One District One Product'. Some banks say other products are considered too; ask the District Resource Person.",
        "ಹೊಸ ಘಟಕಗಳಿಗೆ ಜಿಲ್ಲೆಯ 'ಒಂದು ಜಿಲ್ಲೆ ಒಂದು ಉತ್ಪನ್ನ'ಕ್ಕೆ ಮಾತ್ರ ನೆರವು. ಬೇರೆ ಉತ್ಪನ್ನಗಳನ್ನೂ ಪರಿಗಣಿಸುತ್ತಾರೆ ಎಂದು ಕೆಲವು ಬ್ಯಾಂಕ್‌ಗಳು ಹೇಳುತ್ತವೆ; ಜಿಲ್ಲಾ ಸಂಪನ್ಮೂಲ ವ್ಯಕ್ತಿಯನ್ನು ಕೇಳಿ.",
        "नई इकाइयों को सिर्फ़ ज़िले के 'एक ज़िला एक उत्पाद' के लिए मदद मिलती है। कुछ बैंक कहते हैं दूसरे उत्पाद भी देखे जाते हैं; ज़िला रिसोर्स पर्सन से पूछें।",
      ),
      source: { url: G, page: '6', quote: 'New units, whether for individuals or groups would only be supported for ODOP products.' },
      when: [{ fact: 'business_stage', op: 'eq', value: 'new' }],
      all: [{ fact: 'odop_product', op: 'eq', value: true }],
    },
  ],
  documents: [
    t('Aadhaar and PAN', 'ಆಧಾರ್ ಮತ್ತು ಪ್ಯಾನ್', 'आधार और पैन'),
    t('6 months of bank statements', '6 ತಿಂಗಳ ಬ್ಯಾಂಕ್ ಸ್ಟೇಟ್‌ಮೆಂಟ್', '6 महीने का बैंक स्टेटमेंट'),
    t('Quotations for the machines', 'ಯಂತ್ರಗಳ ದರಪಟ್ಟಿ', 'मशीनों के कोटेशन'),
    t('Project report (the District Resource Person helps make it)', 'ಯೋಜನಾ ವರದಿ (ಜಿಲ್ಲಾ ಸಂಪನ್ಮೂಲ ವ್ಯಕ್ತಿ ಸಹಾಯ ಮಾಡುತ್ತಾರೆ)', 'प्रोजेक्ट रिपोर्ट (ज़िला रिसोर्स पर्सन बनाने में मदद करते हैं)'),
    t('Rent agreement or ownership proof of the premises', 'ಸ್ಥಳದ ಬಾಡಿಗೆ ಒಪ್ಪಂದ ಅಥವಾ ಮಾಲೀಕತ್ವ ಪುರಾವೆ', 'जगह का किराया अनुबंध या मालिकाना सबूत'),
  ],
  howToApply: t(
    'Apply on the PMFME portal (pmfme.mofpi.gov.in). A District Resource Person helps you make the project report and the bank application, free of charge. The bank gives the loan; the subsidy comes after.',
    'ಪಿಎಂಎಫ್‌ಎಂಇ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ (pmfme.mofpi.gov.in) ಅರ್ಜಿ ಸಲ್ಲಿಸಿ. ಜಿಲ್ಲಾ ಸಂಪನ್ಮೂಲ ವ್ಯಕ್ತಿ ಯೋಜನಾ ವರದಿ ಮತ್ತು ಬ್ಯಾಂಕ್ ಅರ್ಜಿ ಮಾಡಲು ಉಚಿತವಾಗಿ ಸಹಾಯ ಮಾಡುತ್ತಾರೆ. ಬ್ಯಾಂಕ್ ಸಾಲ ನೀಡುತ್ತದೆ; ಸಹಾಯಧನ ನಂತರ ಬರುತ್ತದೆ.',
    'पीएमएफ़एमई पोर्टल (pmfme.mofpi.gov.in) पर आवेदन करें। ज़िला रिसोर्स पर्सन प्रोजेक्ट रिपोर्ट और बैंक आवेदन बनाने में मुफ़्त मदद करते हैं। बैंक कर्ज़ देता है; सब्सिडी बाद में आती है।',
  ),
  applyUrl: 'https://pmfme.mofpi.gov.in/',
  window: {
    kind: 'paused',
    note: t(
      'The scheme ran until September 2026. A new five-year scheme has been proposed but not yet approved, and the portal was not working on 7 December 2026. Ask the District Resource Person before taking a loan that counts on this subsidy.',
      'ಈ ಯೋಜನೆ ಸೆಪ್ಟೆಂಬರ್ 2026ರವರೆಗೆ ಇತ್ತು. ಹೊಸ ಐದು ವರ್ಷದ ಯೋಜನೆ ಪ್ರಸ್ತಾಪವಾಗಿದೆ ಆದರೆ ಇನ್ನೂ ಅನುಮೋದನೆಯಾಗಿಲ್ಲ, ಮತ್ತು 7 ಡಿಸೆಂಬರ್ 2026ರಂದು ಪೋರ್ಟಲ್ ಕೆಲಸ ಮಾಡುತ್ತಿರಲಿಲ್ಲ. ಈ ಸಹಾಯಧನ ನಂಬಿ ಸಾಲ ತೆಗೆದುಕೊಳ್ಳುವ ಮೊದಲು ಜಿಲ್ಲಾ ಸಂಪನ್ಮೂಲ ವ್ಯಕ್ತಿಯನ್ನು ಕೇಳಿ.',
      'यह योजना सितंबर 2026 तक थी। नई पाँच साल की योजना प्रस्तावित है पर अभी मंज़ूर नहीं हुई, और 7 दिसंबर 2026 को पोर्टल काम नहीं कर रहा था। इस सब्सिडी के भरोसे कर्ज़ लेने से पहले ज़िला रिसोर्स पर्सन से पूछें।',
    ),
  },
  sources: [
    { title: 'PMFME scheme guidelines (June 2020)', url: G, date: '2020-06-01' },
    { title: 'MoFPI: PMFME scheme page', url: PAGE },
    { title: 'PIB: PMFME extended till September 2026 (22 May 2026)', url: EXTENSION, date: '2026-05-22' },
    { title: 'PIB backgrounder: new units only for ODOP products (September 2025)', url: PIB_2025, date: '2025-09-26' },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'Running pickle unit with 3 workers, 10th pass, buying machines: eligible',
      facts: {
        business_stage: 'running', activity_sector: 'manufacturing', food_processing: true, workers: 3, age: 38, education: '10th', family_got_pmfme: false, loan_purpose: 'machines',
      },
      expect: 'eligible',
    },
    {
      name: 'New unit, ODOP not asked yet: maybe',
      facts: { business_stage: 'new', activity_sector: 'manufacturing', food_processing: true, workers: 0, age: 30, education: '12th', family_got_pmfme: false, loan_purpose: 'start' },
      expect: 'maybe',
      because: ['new_unit_odop'],
    },
    {
      name: 'Studied below 8th: not eligible',
      facts: {
        business_stage: 'running', activity_sector: 'manufacturing', food_processing: true, workers: 2, age: 45, education: 'below_8', family_got_pmfme: false, loan_purpose: 'machines',
      },
      expect: 'not_eligible',
      because: ['eighth_pass'],
    },
    {
      name: 'Tailor (not food): not eligible',
      facts: { business_stage: 'running', activity_sector: 'services', workers: 0, age: 35, loan_purpose: 'machines' },
      expect: 'not_eligible',
      because: ['food_processing'],
    },
  ],
};
