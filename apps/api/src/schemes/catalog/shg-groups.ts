import type { SchemeData } from '../scheme.schema.js';
import { t } from './text.js';

/**
 * Group schemes for women's self-help groups. The group borrows, not one person; until groups can apply in Saathi,
 * a member is matched on her own answers and told that her group applies.
 */
const RBI_NRLM = 'https://www.rbi.org.in/Scripts/BS_ViewMasCirculardetails.aspx?id=12806';
const RBI_NULM_ENDED = 'https://www.rbi.org.in/scripts/NotificationUser.aspx?Id=12851&Mode=0';
const DWCD_RTI = 'https://dwcd.karnataka.gov.in/uploads/media_to_upload1794895841.pdf';
const DISTRICT_PAGE = 'https://bangalorerural.nic.in/en/programmes-for-womens/';

export const shgBankLinkage: SchemeData = {
  id: 'shg-bank-linkage',
  name: t(
    'SHG bank loan with interest help (DAY-NRLM, Sanjeevini)',
    'ಸ್ವಸಹಾಯ ಸಂಘಕ್ಕೆ ಬಡ್ಡಿ ನೆರವಿನ ಬ್ಯಾಂಕ್ ಸಾಲ (ಡೇ-ಎನ್‌ಆರ್‌ಎಲ್‌ಎಂ, ಸಂಜೀವಿನಿ)',
    'स्वयं सहायता समूह को ब्याज मदद वाला बैंक कर्ज़ (DAY-NRLM, संजीवनी)',
  ),
  runBy: t(
    'Ministry of Rural Development, through banks and Sanjeevini (Karnataka State Rural Livelihood Promotion Society)',
    'ಗ್ರಾಮೀಣಾಭಿವೃದ್ಧಿ ಸಚಿವಾಲಯ, ಬ್ಯಾಂಕ್‌ಗಳು ಮತ್ತು ಸಂಜೀವಿನಿ (ಕರ್ನಾಟಕ ರಾಜ್ಯ ಗ್ರಾಮೀಣ ಜೀವನೋಪಾಯ ಸಂವರ್ಧನಾ ಸಂಸ್ಥೆ) ಮೂಲಕ',
    'ग्रामीण विकास मंत्रालय, बैंकों और संजीवनी (कर्नाटक राज्य ग्रामीण आजीविका संवर्धन सोसाइटी) के ज़रिए',
  ),
  level: 'central',
  benefitType: 'interest',
  benefit: t(
    'Bank loans to the group in growing doses (₹1.5 lakh or more first, then ₹3 lakh, then ₹6 lakh and up) with no collateral up to ₹10 lakh. Loans up to ₹3 lakh at 7% interest. A one-time revolving fund of ₹20,000–30,000 for the group.',
    'ಸಂಘಕ್ಕೆ ಹಂತ ಹಂತವಾಗಿ ಹೆಚ್ಚುವ ಬ್ಯಾಂಕ್ ಸಾಲ (ಮೊದಲು ₹1.5 ಲಕ್ಷ ಅಥವಾ ಹೆಚ್ಚು, ನಂತರ ₹3 ಲಕ್ಷ, ನಂತರ ₹6 ಲಕ್ಷ ಮತ್ತು ಮೇಲ್ಪಟ್ಟು), ₹10 ಲಕ್ಷದವರೆಗೆ ಜಾಮೀನು ಇಲ್ಲ. ₹3 ಲಕ್ಷದವರೆಗಿನ ಸಾಲಕ್ಕೆ ಶೇ.7 ಬಡ್ಡಿ. ಸಂಘಕ್ಕೆ ಒಮ್ಮೆ ₹20,000–30,000 ಸುತ್ತುನಿಧಿ.',
    'समूह को धीरे-धीरे बढ़ते बैंक कर्ज़ (पहले ₹1.5 लाख या ज़्यादा, फिर ₹3 लाख, फिर ₹6 लाख और ऊपर), ₹10 लाख तक बिना गारंटी। ₹3 लाख तक के कर्ज़ पर 7% ब्याज। समूह को एक बार ₹20,000–30,000 का रिवॉल्विंग फ़ंड।',
  ),
  conditions: [
    {
      id: 'woman',
      label: t('You are a woman', 'ನೀವು ಮಹಿಳೆ', 'आप महिला हैं'),
      failReason: t(
        "These are women's groups. Groups of persons with disabilities, elders or transgender persons can include men: ask Sanjeevini.",
        'ಇವು ಮಹಿಳಾ ಸಂಘಗಳು. ಅಂಗವಿಕಲರು, ಹಿರಿಯರು ಅಥವಾ ತೃತೀಯ ಲಿಂಗಿಗಳ ಸಂಘಗಳಲ್ಲಿ ಪುರುಷರೂ ಇರಬಹುದು: ಸಂಜೀವಿನಿಯಲ್ಲಿ ಕೇಳಿ.',
        'ये महिला समूह हैं। दिव्यांग, बुज़ुर्ग या ट्रांसजेंडर व्यक्तियों के समूहों में पुरुष भी हो सकते हैं: संजीवनी से पूछें।',
      ),
      source: {
        url: RBI_NRLM,
        quote:
          'DAY-NRLM promotes affinity-based women Self Help Groups (SHGs). However, only in case of groups to be formed with persons with disabilities and other special categories like elders and transgenders, DAY-NRLM may have both men and women in the Self-Help Groups.',
      },
      all: [{ fact: 'gender', op: 'in', value: ['female', 'transgender'] }],
    },
    {
      id: 'shg',
      label: t(
        'You are in a self-help group that has been active for at least 6 months',
        'ನೀವು ಕನಿಷ್ಠ 6 ತಿಂಗಳಿಂದ ಸಕ್ರಿಯವಾಗಿರುವ ಸ್ವಸಹಾಯ ಸಂಘದಲ್ಲಿದ್ದೀರಿ',
        'आप ऐसे स्वयं सहायता समूह में हैं जो कम से कम 6 महीने से चल रहा है',
      ),
      failReason: t(
        'The group borrows, not one person. Join a self-help group (10–20 women) through Sanjeevini; after 6 months of regular meetings and savings it can get a loan.',
        'ಒಬ್ಬರಲ್ಲ, ಸಂಘ ಸಾಲ ಪಡೆಯುತ್ತದೆ. ಸಂಜೀವಿನಿ ಮೂಲಕ ಸ್ವಸಹಾಯ ಸಂಘಕ್ಕೆ (10–20 ಮಹಿಳೆಯರು) ಸೇರಿ; 6 ತಿಂಗಳ ನಿಯಮಿತ ಸಭೆ ಮತ್ತು ಉಳಿತಾಯದ ನಂತರ ಸಾಲ ಸಿಗಬಹುದು.',
        'कर्ज़ समूह लेता है, एक व्यक्ति नहीं। संजीवनी के ज़रिए स्वयं सहायता समूह (10–20 महिलाएँ) से जुड़ें; 6 महीने की नियमित बैठक और बचत के बाद कर्ज़ मिल सकता है।',
      ),
      source: {
        url: RBI_NRLM,
        quote: 'SHGs should be in active existence for at least 6 months as per their books of accounts (and not from the date of opening of S/B account).',
      },
      all: [{ fact: 'shg_member', op: 'eq', value: true }],
    },
    {
      id: 'rural',
      label: t('Your group is in a village', 'ನಿಮ್ಮ ಸಂಘ ಹಳ್ಳಿಯಲ್ಲಿದೆ', 'आपका समूह गाँव में है'),
      failReason: t(
        'The 7% interest help is only for village groups. The town scheme (DAY-NULM) ended in September 2024; town groups can still borrow from banks at normal rates.',
        'ಶೇ.7 ಬಡ್ಡಿ ನೆರವು ಹಳ್ಳಿಯ ಸಂಘಗಳಿಗೆ ಮಾತ್ರ. ಪಟ್ಟಣದ ಯೋಜನೆ (ಡೇ-ಎನ್‌ಯುಎಲ್‌ಎಂ) ಸೆಪ್ಟೆಂಬರ್ 2024ಕ್ಕೆ ಮುಗಿದಿದೆ; ಪಟ್ಟಣದ ಸಂಘಗಳು ಸಾಮಾನ್ಯ ಬಡ್ಡಿಗೆ ಬ್ಯಾಂಕ್ ಸಾಲ ಪಡೆಯಬಹುದು.',
        '7% ब्याज मदद सिर्फ़ गाँव के समूहों के लिए है। शहर की योजना (DAY-NULM) सितंबर 2024 में ख़त्म हो गई; शहर के समूह आम ब्याज पर बैंक से कर्ज़ ले सकते हैं।',
      ),
      source: { url: RBI_NRLM, quote: 'The scheme is limited to Women Self Help Groups under DAY-NRLM in rural areas only.' },
      all: [{ fact: 'area', op: 'eq', value: 'rural' }],
    },
  ],
  documents: [
    t('The group\'s savings account passbook and books of accounts', 'ಸಂಘದ ಉಳಿತಾಯ ಖಾತೆ ಪಾಸ್‌ಬುಕ್ ಮತ್ತು ಲೆಕ್ಕದ ಪುಸ್ತಕಗಳು', 'समूह की बचत खाता पासबुक और हिसाब की किताबें'),
    t('Micro credit plan made with Sanjeevini', 'ಸಂಜೀವಿನಿಯೊಂದಿಗೆ ಮಾಡಿದ ಕಿರು ಸಾಲ ಯೋಜನೆ', 'संजीवनी के साथ बनी सूक्ष्म ऋण योजना'),
    t("Members' KYC (Aadhaar, photo)", 'ಸದಸ್ಯರ ಕೆವೈಸಿ (ಆಧಾರ್, ಭಾವಚಿತ್ರ)', 'सदस्यों का KYC (आधार, फ़ोटो)'),
    t('Common loan application form, signed by the group', 'ಸಂಘ ಸಹಿ ಮಾಡಿದ ಸಾಮಾನ್ಯ ಸಾಲ ಅರ್ಜಿ ನಮೂನೆ', 'समूह के हस्ताक्षर वाला सामान्य कर्ज़ आवेदन फ़ॉर्म'),
  ],
  howToApply: t(
    "The group applies at its bank branch, with help from the Sanjeevini staff in the gram panchayat. Open all year. The group must meet and save regularly, lend among members, repay on time and keep its books up to date, and pass the bank's grading.",
    'ಗ್ರಾಮ ಪಂಚಾಯಿತಿಯ ಸಂಜೀವಿನಿ ಸಿಬ್ಬಂದಿಯ ಸಹಾಯದಿಂದ ಸಂಘ ತನ್ನ ಬ್ಯಾಂಕ್ ಶಾಖೆಯಲ್ಲಿ ಅರ್ಜಿ ಸಲ್ಲಿಸುತ್ತದೆ. ವರ್ಷವಿಡೀ ತೆರೆದಿರುತ್ತದೆ. ಸಂಘ ನಿಯಮಿತವಾಗಿ ಸಭೆ ಸೇರಬೇಕು, ಉಳಿತಾಯ ಮಾಡಬೇಕು, ಸದಸ್ಯರಿಗೆ ಸಾಲ ಕೊಡಬೇಕು, ಸಮಯಕ್ಕೆ ಮರುಪಾವತಿಸಬೇಕು, ಲೆಕ್ಕ ಸರಿಯಾಗಿಡಬೇಕು ಮತ್ತು ಬ್ಯಾಂಕ್ ಶ್ರೇಣೀಕರಣದಲ್ಲಿ ತೇರ್ಗಡೆಯಾಗಬೇಕು.',
    'समूह ग्राम पंचायत के संजीवनी कर्मचारियों की मदद से अपनी बैंक शाखा में आवेदन करता है। साल भर खुला रहता है। समूह को नियमित बैठक और बचत करनी होगी, सदस्यों को कर्ज़ देना होगा, समय पर चुकाना होगा, हिसाब ठीक रखना होगा और बैंक की ग्रेडिंग पास करनी होगी।',
  ),
  applyUrl: 'https://ksrlps.karnataka.gov.in/',
  window: {
    kind: 'unconfirmed',
    note: t(
      'Banks lend to self-help groups all year. The 7% interest help was confirmed for 2025-26; the rules for 2026-27 have not been published yet. Ask your bank or Sanjeevini.',
      'ಬ್ಯಾಂಕ್‌ಗಳು ವರ್ಷವಿಡೀ ಸ್ವಸಹಾಯ ಸಂಘಗಳಿಗೆ ಸಾಲ ನೀಡುತ್ತವೆ. ಶೇ.7 ಬಡ್ಡಿ ನೆರವು 2025-26ಕ್ಕೆ ಖಚಿತವಾಗಿತ್ತು; 2026-27ರ ನಿಯಮಗಳು ಇನ್ನೂ ಪ್ರಕಟವಾಗಿಲ್ಲ. ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ಅಥವಾ ಸಂಜೀವಿನಿಯಲ್ಲಿ ಕೇಳಿ.',
      'बैंक साल भर स्वयं सहायता समूहों को कर्ज़ देते हैं। 7% ब्याज मदद 2025-26 के लिए पक्की थी; 2026-27 के नियम अभी छपे नहीं हैं। अपने बैंक या संजीवनी से पूछें।',
    ),
  },
  sources: [
    { title: 'RBI Master Circular: DAY-NRLM (1 April 2025)', url: RBI_NRLM, date: '2025-04-01' },
    { title: 'RBI: DAY-NULM concluded on 30 September 2024', url: RBI_NULM_ENDED, date: '2025-05-21' },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'Village woman in an SHG: eligible',
      facts: { gender: 'female', shg_member: true, area: 'rural' },
      expect: 'eligible',
    },
    {
      name: 'Town SHG: not eligible',
      facts: { gender: 'female', shg_member: true, area: 'urban' },
      expect: 'not_eligible',
      because: ['rural'],
    },
    {
      name: 'Village woman, SHG not asked yet: maybe',
      facts: { gender: 'female', area: 'rural' },
      expect: 'maybe',
      because: ['shg'],
    },
  ],
};

export const streeShakti: SchemeData = {
  id: 'stree-shakti',
  name: t('Stree Shakti women\'s groups', 'ಸ್ತ್ರೀಶಕ್ತಿ ಮಹಿಳಾ ಸಂಘಗಳು', 'स्त्री शक्ति महिला समूह'),
  runBy: t(
    'Department of Women and Child Development, Karnataka (through anganwadi workers and the CDPO office)',
    'ಮಹಿಳಾ ಮತ್ತು ಮಕ್ಕಳ ಅಭಿವೃದ್ಧಿ ಇಲಾಖೆ, ಕರ್ನಾಟಕ (ಅಂಗನವಾಡಿ ಕಾರ್ಯಕರ್ತೆಯರು ಮತ್ತು ಸಿಡಿಪಿಒ ಕಚೇರಿ ಮೂಲಕ)',
    'महिला और बाल विकास विभाग, कर्नाटक (आंगनवाड़ी कार्यकर्ताओं और सीडीपीओ दफ़्तर के ज़रिए)',
  ),
  level: 'karnataka',
  benefitType: 'loan',
  benefit: t(
    'Support for the group: training, help to get bank loans, and in 2025-26 a revolving fund of ₹5,000 for SC groups. We could not confirm any interest subsidy running now.',
    'ಸಂಘಕ್ಕೆ ನೆರವು: ತರಬೇತಿ, ಬ್ಯಾಂಕ್ ಸಾಲ ಪಡೆಯಲು ಸಹಾಯ, ಮತ್ತು 2025-26ರಲ್ಲಿ ಪ.ಜಾ ಸಂಘಗಳಿಗೆ ₹5,000 ಸುತ್ತುನಿಧಿ. ಈಗ ಯಾವುದೇ ಬಡ್ಡಿ ಸಹಾಯಧನ ಇದೆ ಎಂದು ಖಚಿತಪಡಿಸಲಾಗಲಿಲ್ಲ.',
    'समूह को मदद: प्रशिक्षण, बैंक कर्ज़ दिलाने में मदद, और 2025-26 में SC समूहों को ₹5,000 का रिवॉल्विंग फ़ंड। अभी कोई ब्याज सब्सिडी चल रही है, यह पक्का नहीं कर पाए।',
  ),
  conditions: [
    {
      id: 'woman',
      label: t('You are a woman', 'ನೀವು ಮಹಿಳೆ', 'आप महिला हैं'),
      failReason: t("Stree Shakti groups are women's groups.", 'ಸ್ತ್ರೀಶಕ್ತಿ ಸಂಘಗಳು ಮಹಿಳಾ ಸಂಘಗಳು.', 'स्त्री शक्ति समूह महिला समूह हैं।'),
      source: { url: DWCD_RTI, page: '3-4', quote: 'ಮಾರ್ಚ್-2026ರ ಅಂತ್ಯಕ್ಕೆ ಸ್ತ್ರೀಶಕ್ತಿ ಗುಂಪುಗಳಲ್ಲಿ ಒಟ್ಟು 25.36 ಲಕ್ಷ ಮಹಿಳಾ ಸದಸ್ಯರಿದ್ದು' },
      all: [{ fact: 'gender', op: 'eq', value: 'female' }],
    },
    {
      id: 'shg',
      label: t('You are in a self-help group', 'ನೀವು ಸ್ವಸಹಾಯ ಸಂಘದಲ್ಲಿದ್ದೀರಿ', 'आप स्वयं सहायता समूह में हैं'),
      failReason: t(
        'Help goes to groups. Ask your anganwadi worker about joining or forming a Stree Shakti group.',
        'ನೆರವು ಸಂಘಗಳಿಗೆ. ಸ್ತ್ರೀಶಕ್ತಿ ಸಂಘಕ್ಕೆ ಸೇರಲು ಅಥವಾ ರಚಿಸಲು ನಿಮ್ಮ ಅಂಗನವಾಡಿ ಕಾರ್ಯಕರ್ತೆಯನ್ನು ಕೇಳಿ.',
        'मदद समूहों को मिलती है। स्त्री शक्ति समूह से जुड़ने या बनाने के बारे में अपनी आंगनवाड़ी कार्यकर्ता से पूछें।',
      ),
      source: { url: DWCD_RTI, page: '3-4', quote: 'ರಾಜ್ಯದಲ್ಲಿ ಒಟ್ಟು 1,65,960 ಸ್ತ್ರೀಶಕ್ತಿ ಸ್ವಸಹಾಯ ಗುಂಪುಗಳು ರಚನೆಯಾಗಿವೆ.' },
      all: [{ fact: 'shg_member', op: 'eq', value: true }],
    },
  ],
  documents: [
    t("The group's savings account passbook and books", 'ಸಂಘದ ಉಳಿತಾಯ ಖಾತೆ ಪಾಸ್‌ಬುಕ್ ಮತ್ತು ಪುಸ್ತಕಗಳು', 'समूह की बचत खाता पासबुक और किताबें'),
    t("Members' Aadhaar", 'ಸದಸ್ಯರ ಆಧಾರ್', 'सदस्यों का आधार'),
  ],
  howToApply: t(
    'There is no application round. Groups are formed and supported through the anganwadi worker and the CDPO office; the group then borrows from its bank. A group following the NRLM rules can also get the 7% bank loan.',
    'ಅರ್ಜಿ ಆಹ್ವಾನ ಇಲ್ಲ. ಅಂಗನವಾಡಿ ಕಾರ್ಯಕರ್ತೆ ಮತ್ತು ಸಿಡಿಪಿಒ ಕಚೇರಿ ಮೂಲಕ ಸಂಘಗಳು ರಚನೆಯಾಗಿ ನೆರವು ಪಡೆಯುತ್ತವೆ; ನಂತರ ಸಂಘ ತನ್ನ ಬ್ಯಾಂಕ್‌ನಿಂದ ಸಾಲ ಪಡೆಯುತ್ತದೆ. ಎನ್‌ಆರ್‌ಎಲ್‌ಎಂ ನಿಯಮ ಪಾಲಿಸುವ ಸಂಘ ಶೇ.7ರ ಬ್ಯಾಂಕ್ ಸಾಲವನ್ನೂ ಪಡೆಯಬಹುದು.',
    'कोई आवेदन दौर नहीं है। आंगनवाड़ी कार्यकर्ता और सीडीपीओ दफ़्तर के ज़रिए समूह बनते और मदद पाते हैं; फिर समूह अपने बैंक से कर्ज़ लेता है। NRLM के नियम मानने वाला समूह 7% वाला बैंक कर्ज़ भी ले सकता है।',
  ),
  window: {
    kind: 'unconfirmed',
    note: t(
      'Still running in 2025-26, with no application round. Ask your anganwadi worker or the CDPO office what the group can get this year.',
      '2025-26ರಲ್ಲಿ ಇನ್ನೂ ನಡೆಯುತ್ತಿದೆ, ಅರ್ಜಿ ಆಹ್ವಾನ ಇಲ್ಲ. ಈ ವರ್ಷ ಸಂಘಕ್ಕೆ ಏನು ಸಿಗುತ್ತದೆ ಎಂದು ಅಂಗನವಾಡಿ ಕಾರ್ಯಕರ್ತೆ ಅಥವಾ ಸಿಡಿಪಿಒ ಕಚೇರಿಯಲ್ಲಿ ಕೇಳಿ.',
      '2025-26 में अभी भी चल रही है, कोई आवेदन दौर नहीं। इस साल समूह को क्या मिल सकता है, आंगनवाड़ी कार्यकर्ता या सीडीपीओ दफ़्तर से पूछें।',
    ),
  },
  sources: [
    { title: 'DWCD Karnataka, RTI 4(1)(b) disclosure, March 2026 (Kannada): Stree Shakti budget and revolving fund', url: DWCD_RTI, date: '2026-03-31' },
    { title: 'Bengaluru Rural district: programmes for women (older figures, up to 2018)', url: DISTRICT_PAGE },
  ],
  lastChecked: '2026-12-07',
  tests: [
    {
      name: 'Woman in an SHG: eligible',
      facts: { gender: 'female', shg_member: true },
      expect: 'eligible',
    },
    {
      name: 'Woman not in an SHG: not eligible',
      facts: { gender: 'female', shg_member: false },
      expect: 'not_eligible',
      because: ['shg'],
    },
  ],
};
