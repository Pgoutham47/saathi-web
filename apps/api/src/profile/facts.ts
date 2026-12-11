/**
 * Everything Saathi may ask an applicant, defined once: the question in three languages, the kind of answer,
 * and when it is asked. Scheme rules refer to these keys, so a rule can only use a fact we actually ask for.
 *
 * The interview asks in the order of FACT_KEYS, skipping any whose `askIf` is false. Core facts are asked of everyone,
 * because more than scheme matching uses them (the bank's file, the score, routing, the fairness report). Every other
 * question is asked only while a scheme that still fits could turn on it (interview/questions.ts), so what is asked
 * follows the business: a tailor is asked about the family trade, a pickle maker about food processing.
 *
 * The Kannada and Hindi texts need checking by a native speaker before launch.
 */

export interface Text {
  en: string;
  kn: string;
  hi: string;
}

const t = (en: string, kn: string, hi: string): Text => ({ en, kn, hi });

export const FACT_KEYS = [
  // The business first: what it is decides which questions matter.
  'business_stage',
  'loan_purpose',
  'funding_deadline',
  'loan_amount',
  'activity_sector',
  'activity',
  'traditional_trade',
  'family_trade',
  'food_processing',
  'ip_excluded_activity',
  'odop_product',
  'vendor_proof',
  'business_age_years',
  'workers',
  'first_business',
  'expansion_25pct',
  'got_govt_subsidy_before',
  'family_got_pmfme',
  // Where it is
  'district',
  'area',
  // The person
  'gender',
  'age',
  'social_category',
  'bc_category',
  'bc_own_corporation',
  'is_minority',
  'minority_religion',
  'safai_karamchari',
  'shg_member',
  'education',
  'family_income',
  'corporation_benefit_before',
  // The loan
  'driving_licence',
  'loan_default',
  'govt_scheme_loan_5y',
  'mudra_tarun_repaid',
  'govt_employee_family',
  'existing_loans',
  'heard_of_schemes',
  'last_loan_attempt',
  // Phase 6 groups: filled by Saathi from the group's records; asked only of a group whose records left one out
  'applicant_type',
  'group_kind',
  'group_months_active',
  'group_members',
  'group_meets_regularly',
  'group_books_updated',
  'group_internal_lending',
] as const;

export type FactKey = (typeof FACT_KEYS)[number];
export type FactValue = string | number | boolean;
export type Facts = Partial<Record<FactKey, FactValue>>;

export interface FactOption {
  value: string;
  label: Text;
}

export interface FactDef {
  key: FactKey;
  /** `loans`: the applicant lists their current loans, then says they are done (stored as true). */
  kind: 'enum' | 'boolean' | 'number' | 'text' | 'loans';
  question: Text;
  hint?: Text;
  options?: FactOption[];
  min?: number;
  max?: number;
  unit?: 'rupees' | 'years';
  /** Asked of everyone. Otherwise asked only when a scheme that still fits needs it, and the applicant may say "not sure". */
  core: boolean;
  /** Skip the question when this is false (for example, how long the business has run, for a new business). */
  askIf?: (facts: Facts) => boolean;
  /** Free-text answers that no rule reads: the two field questions and the description of the work. */
  informational?: boolean;
}

const opt = (value: string, en: string, kn: string, hi: string): FactOption => ({ value, label: t(en, kn, hi) });

export const VISHWAKARMA_TRADES: FactOption[] = [
  opt('carpenter', 'Carpenter', 'ಬಡಗಿ', 'बढ़ई'),
  opt('boat_maker', 'Boat maker', 'ದೋಣಿ ತಯಾರಕ', 'नाव बनाने वाले'),
  opt('armourer', 'Armourer', 'ಆಯುಧ ತಯಾರಕ', 'अस्त्रकार'),
  opt('blacksmith', 'Blacksmith', 'ಕಮ್ಮಾರ', 'लोहार'),
  opt('hammer_toolkit_maker', 'Hammer and tool kit maker', 'ಸುತ್ತಿಗೆ ಮತ್ತು ಉಪಕರಣ ತಯಾರಕ', 'हथौड़ा और टूलकिट निर्माता'),
  opt('locksmith', 'Locksmith', 'ಬೀಗ ತಯಾರಕ', 'ताला बनाने वाले'),
  opt('goldsmith', 'Goldsmith', 'ಅಕ್ಕಸಾಲಿಗ', 'सुनार'),
  opt('potter', 'Potter', 'ಕುಂಬಾರ', 'कुम्हार'),
  opt('sculptor_stone_breaker', 'Sculptor, stone carver or stone breaker', 'ಶಿಲ್ಪಿ ಅಥವಾ ಕಲ್ಲು ಕುಟಿಗ', 'मूर्तिकार या पत्थर तोड़ने वाले'),
  opt('cobbler', 'Cobbler or footwear maker', 'ಚಮ್ಮಾರ', 'मोची'),
  opt('mason', 'Mason', 'ಗಾರೆ ಕೆಲಸಗಾರ', 'राजमिस्त्री'),
  opt('basket_mat_broom_coir', 'Basket, mat or broom maker, coir weaver', 'ಬುಟ್ಟಿ, ಚಾಪೆ, ಪೊರಕೆ ತಯಾರಕ ಅಥವಾ ನಾರು ನೇಕಾರ', 'टोकरी, चटाई, झाड़ू बनाने वाले या कॉयर बुनकर'),
  opt('doll_toy_maker', 'Traditional doll and toy maker', 'ಸಾಂಪ್ರದಾಯಿಕ ಗೊಂಬೆ ಮತ್ತು ಆಟಿಕೆ ತಯಾರಕ', 'पारंपरिक गुड़िया और खिलौने बनाने वाले'),
  opt('barber', 'Barber', 'ಕ್ಷೌರಿಕ', 'नाई'),
  opt('garland_maker', 'Garland maker', 'ಹೂಮಾಲೆ ತಯಾರಕ', 'माला बनाने वाले'),
  opt('washerman', 'Washerman', 'ಅಗಸ', 'धोबी'),
  opt('tailor', 'Tailor', 'ದರ್ಜಿ', 'दर्ज़ी'),
  opt('fishing_net_maker', 'Fishing net maker', 'ಮೀನಿನ ಬಲೆ ತಯಾರಕ', 'मछली का जाल बनाने वाले'),
];

export const KARNATAKA_DISTRICTS: FactOption[] = [
  opt('bagalkot', 'Bagalkot', 'ಬಾಗಲಕೋಟೆ', 'बागलकोट'),
  opt('ballari', 'Ballari', 'ಬಳ್ಳಾರಿ', 'बल्लारी'),
  opt('belagavi', 'Belagavi', 'ಬೆಳಗಾವಿ', 'बेलगावी'),
  opt('bengaluru_rural', 'Bengaluru Rural', 'ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ', 'बेंगलुरु ग्रामीण'),
  opt('bengaluru_urban', 'Bengaluru Urban', 'ಬೆಂಗಳೂರು ನಗರ', 'बेंगलुरु शहरी'),
  opt('bengaluru_south', 'Bengaluru South (Ramanagara)', 'ಬೆಂಗಳೂರು ದಕ್ಷಿಣ (ರಾಮನಗರ)', 'बेंगलुरु दक्षिण (रामनगर)'),
  opt('bidar', 'Bidar', 'ಬೀದರ್', 'बीदर'),
  opt('chamarajanagar', 'Chamarajanagar', 'ಚಾಮರಾಜನಗರ', 'चामराजनगर'),
  opt('chikkaballapur', 'Chikkaballapur', 'ಚಿಕ್ಕಬಳ್ಳಾಪುರ', 'चिक्कबल्लापुर'),
  opt('chikkamagaluru', 'Chikkamagaluru', 'ಚಿಕ್ಕಮಗಳೂರು', 'चिक्कमगलूरु'),
  opt('chitradurga', 'Chitradurga', 'ಚಿತ್ರದುರ್ಗ', 'चित्रदुर्ग'),
  opt('dakshina_kannada', 'Dakshina Kannada', 'ದಕ್ಷಿಣ ಕನ್ನಡ', 'दक्षिण कन्नड़'),
  opt('davanagere', 'Davanagere', 'ದಾವಣಗೆರೆ', 'दावणगेरे'),
  opt('dharwad', 'Dharwad', 'ಧಾರವಾಡ', 'धारवाड़'),
  opt('gadag', 'Gadag', 'ಗದಗ', 'गदग'),
  opt('hassan', 'Hassan', 'ಹಾಸನ', 'हासन'),
  opt('haveri', 'Haveri', 'ಹಾವೇರಿ', 'हावेरी'),
  opt('kalaburagi', 'Kalaburagi', 'ಕಲಬುರಗಿ', 'कलबुर्गी'),
  opt('kodagu', 'Kodagu', 'ಕೊಡಗು', 'कोडगु'),
  opt('kolar', 'Kolar', 'ಕೋಲಾರ', 'कोलार'),
  opt('koppal', 'Koppal', 'ಕೊಪ್ಪಳ', 'कोप्पल'),
  opt('mandya', 'Mandya', 'ಮಂಡ್ಯ', 'मंड्या'),
  opt('mysuru', 'Mysuru', 'ಮೈಸೂರು', 'मैसूरु'),
  opt('raichur', 'Raichur', 'ರಾಯಚೂರು', 'रायचूर'),
  opt('shivamogga', 'Shivamogga', 'ಶಿವಮೊಗ್ಗ', 'शिवमोग्गा'),
  opt('tumakuru', 'Tumakuru', 'ತುಮಕೂರು', 'तुमकुरु'),
  opt('udupi', 'Udupi', 'ಉಡುಪಿ', 'उडुपी'),
  opt('uttara_kannada', 'Uttara Kannada', 'ಉತ್ತರ ಕನ್ನಡ', 'उत्तर कन्नड़'),
  opt('vijayapura', 'Vijayapura', 'ವಿಜಯಪುರ', 'विजयपुरा'),
  opt('vijayanagara', 'Vijayanagara', 'ವಿಜಯನಗರ', 'विजयनगर'),
  opt('yadgir', 'Yadgir', 'ಯಾದಗಿರಿ', 'यादगीर'),
  opt('outside_karnataka', 'Outside Karnataka', 'ಕರ್ನಾಟಕದ ಹೊರಗೆ', 'कर्नाटक से बाहर'),
];

const YES_NO: FactOption[] = [opt('true', 'Yes', 'ಹೌದು', 'हाँ'), opt('false', 'No', 'ಇಲ್ಲ', 'नहीं')];

const running = (f: Facts) => f.business_stage === 'running';

/**
 * Work that suggests sanitation or waste work, in the applicant's own words. The sanitation-work question is sensitive,
 * so it is asked only when the described work points to it (never from caste); an applicant can still say so to the agent.
 */
const SANITATION_WORK =
  /sanit|sweep|clean|waste|garbage|scrap|recycl|kabad|safai|scaveng|pourakarmika|ಪೌರಕಾರ್ಮಿಕ|ಕಸ|ಸ್ವಚ್ಛ|ಗುಜರಿ|ಸಫಾಯಿ|ನೈರ್ಮಲ್ಯ|सफ़ाई|सफाई|कचरा|कूड़ा|कबाड़|झाड़ू/i;
export const sanitationWorkMentioned = (f: Facts) => typeof f.activity === 'string' && SANITATION_WORK.test(f.activity);

export const FACTS: FactDef[] = [
  {
    key: 'business_stage',
    kind: 'enum',
    core: true,
    question: t(
      'Is your business already running, or are you planning to start one?',
      'ನಿಮ್ಮ ವ್ಯಾಪಾರ ಈಗಾಗಲೇ ನಡೆಯುತ್ತಿದೆಯೇ, ಅಥವಾ ಹೊಸದಾಗಿ ಶುರು ಮಾಡಬೇಕೆಂದಿದ್ದೀರಾ?',
      'क्या आपका कारोबार पहले से चल रहा है, या आप नया शुरू करना चाहते हैं?',
    ),
    options: [
      opt('running', 'Already running', 'ಈಗಾಗಲೇ ನಡೆಯುತ್ತಿದೆ', 'पहले से चल रहा है'),
      opt('new', 'Planning to start', 'ಹೊಸದಾಗಿ ಶುರು ಮಾಡಬೇಕು', 'नया शुरू करना है'),
    ],
  },
  {
    key: 'activity_sector',
    kind: 'enum',
    core: true,
    question: t('What kind of work is it?', 'ಅದು ಯಾವ ರೀತಿಯ ಕೆಲಸ?', 'यह किस तरह का काम है?'),
    options: [
      opt('manufacturing', 'Making things (food, clothes, furniture…)', 'ವಸ್ತುಗಳ ತಯಾರಿಕೆ (ಆಹಾರ, ಬಟ್ಟೆ, ಪೀಠೋಪಕರಣ…)', 'चीज़ें बनाना (खाना, कपड़े, फ़र्नीचर…)'),
      opt('trading', 'A shop or selling goods', 'ಅಂಗಡಿ ಅಥವಾ ಸರಕು ಮಾರಾಟ', 'दुकान या सामान बेचना'),
      opt('services', 'Services (tailoring, repair, salon, transport…)', 'ಸೇವೆಗಳು (ಹೊಲಿಗೆ, ರಿಪೇರಿ, ಸಲೂನ್, ಸಾರಿಗೆ…)', 'सेवाएँ (सिलाई, मरम्मत, सैलून, परिवहन…)'),
      opt('street_vending', 'Street vending (cart, footpath, weekly market)', 'ಬೀದಿ ವ್ಯಾಪಾರ (ಗಾಡಿ, ಫುಟ್‌ಪಾತ್, ಸಂತೆ)', 'रेहड़ी-पटरी (ठेला, फ़ुटपाथ, हाट)'),
      opt('agri_allied', 'Dairy, poultry, fish, bees, goats', 'ಹೈನುಗಾರಿಕೆ, ಕೋಳಿ, ಮೀನು, ಜೇನು, ಆಡು', 'डेयरी, मुर्गी, मछली, मधुमक्खी, बकरी'),
      opt('crop_farming', 'Growing crops', 'ಬೆಳೆ ಬೆಳೆಯುವುದು', 'फ़सल उगाना'),
    ],
  },
  {
    key: 'activity',
    kind: 'text',
    core: true,
    informational: true,
    question: t(
      'In a few words, what do you do or sell?',
      'ಕೆಲವು ಪದಗಳಲ್ಲಿ, ನೀವು ಏನು ಮಾಡುತ್ತೀರಿ ಅಥವಾ ಮಾರುತ್ತೀರಿ?',
      'कुछ शब्दों में, आप क्या करते हैं या बेचते हैं?',
    ),
    hint: t('For example: tailoring, tea stall, dairy', 'ಉದಾಹರಣೆ: ಹೊಲಿಗೆ, ಟೀ ಅಂಗಡಿ, ಹೈನುಗಾರಿಕೆ', 'जैसे: सिलाई, चाय की दुकान, डेयरी'),
  },
  {
    key: 'traditional_trade',
    kind: 'enum',
    core: false,
    askIf: (f) => f.activity_sector === 'manufacturing' || f.activity_sector === 'services',
    question: t(
      'Is your work one of these traditional trades?',
      'ನಿಮ್ಮ ಕೆಲಸ ಈ ಸಾಂಪ್ರದಾಯಿಕ ಕಸುಬುಗಳಲ್ಲಿ ಒಂದೇ?',
      'क्या आपका काम इनमें से कोई पारंपरिक काम है?',
    ),
    options: [...VISHWAKARMA_TRADES, opt('none', 'None of these', 'ಇವುಗಳಲ್ಲಿ ಯಾವುದೂ ಅಲ್ಲ', 'इनमें से कोई नहीं')],
  },
  {
    key: 'business_age_years',
    kind: 'number',
    core: true,
    askIf: running,
    min: 0,
    max: 80,
    unit: 'years',
    question: t('How many years has it been running?', 'ಎಷ್ಟು ವರ್ಷಗಳಿಂದ ನಡೆಯುತ್ತಿದೆ?', 'कितने साल से चल रहा है?'),
    hint: t('Less than a year: enter 0', 'ಒಂದು ವರ್ಷಕ್ಕಿಂತ ಕಡಿಮೆ: 0 ನಮೂದಿಸಿ', 'एक साल से कम: 0 डालें'),
  },
  {
    key: 'district',
    kind: 'enum',
    core: true,
    question: t('Which district is the business in?', 'ವ್ಯಾಪಾರ ಯಾವ ಜಿಲ್ಲೆಯಲ್ಲಿದೆ?', 'कारोबार किस ज़िले में है?'),
    options: KARNATAKA_DISTRICTS,
  },
  {
    key: 'area',
    kind: 'enum',
    core: true,
    question: t('Is it in a village or a town/city?', 'ಅದು ಹಳ್ಳಿಯಲ್ಲಿದೆಯೇ ಅಥವಾ ಪಟ್ಟಣ/ನಗರದಲ್ಲಿದೆಯೇ?', 'यह गाँव में है या शहर/कस्बे में?'),
    options: [
      opt('rural', 'Village', 'ಹಳ್ಳಿ', 'गाँव'),
      opt('urban', 'Town or city', 'ಪಟ್ಟಣ ಅಥವಾ ನಗರ', 'शहर या कस्बा'),
    ],
  },
  {
    key: 'gender',
    kind: 'enum',
    core: true,
    question: t('Are you a woman, a man or transgender?', 'ನೀವು ಮಹಿಳೆಯೇ, ಪುರುಷರೇ ಅಥವಾ ತೃತೀಯ ಲಿಂಗಿಯೇ?', 'आप महिला हैं, पुरुष हैं या ट्रांसजेंडर?'),
    hint: t(
      'Some schemes are only for women. This is used only to match schemes.',
      'ಕೆಲವು ಯೋಜನೆಗಳು ಮಹಿಳೆಯರಿಗೆ ಮಾತ್ರ. ಇದನ್ನು ಯೋಜನೆ ಹೊಂದಿಸಲು ಮಾತ್ರ ಬಳಸುತ್ತೇವೆ.',
      'कुछ योजनाएँ सिर्फ़ महिलाओं के लिए हैं। इसका इस्तेमाल सिर्फ़ योजना मिलाने के लिए होता है।',
    ),
    options: [
      opt('female', 'Woman', 'ಮಹಿಳೆ', 'महिला'),
      opt('male', 'Man', 'ಪುರುಷ', 'पुरुष'),
      opt('transgender', 'Transgender', 'ತೃತೀಯ ಲಿಂಗಿ', 'ट्रांसजेंडर'),
    ],
  },
  {
    key: 'age',
    kind: 'number',
    core: true,
    // Saathi is for adults (DPDP Act: a child's data needs a parent's verifiable consent, which Saathi doesn't collect).
    min: 18,
    max: 100,
    unit: 'years',
    question: t('How old are you?', 'ನಿಮ್ಮ ವಯಸ್ಸು ಎಷ್ಟು?', 'आपकी उम्र कितनी है?'),
  },
  {
    key: 'social_category',
    kind: 'enum',
    core: true,
    question: t('Which category do you belong to?', 'ನೀವು ಯಾವ ವರ್ಗಕ್ಕೆ ಸೇರಿದವರು?', 'आप किस वर्ग से हैं?'),
    hint: t(
      'Some schemes give more help to SC, ST and backward classes. This is used only to match schemes, never to judge you.',
      'ಕೆಲವು ಯೋಜನೆಗಳು ಪರಿಶಿಷ್ಟ ಜಾತಿ, ಪಂಗಡ ಮತ್ತು ಹಿಂದುಳಿದ ವರ್ಗಗಳಿಗೆ ಹೆಚ್ಚು ಸಹಾಯ ನೀಡುತ್ತವೆ. ಇದನ್ನು ಯೋಜನೆ ಹೊಂದಿಸಲು ಮಾತ್ರ ಬಳಸುತ್ತೇವೆ.',
      'कुछ योजनाएँ SC, ST और पिछड़े वर्गों को ज़्यादा मदद देती हैं। इसका इस्तेमाल सिर्फ़ योजना मिलाने के लिए होता है।',
    ),
    options: [
      opt('general', 'General', 'ಸಾಮಾನ್ಯ', 'सामान्य'),
      opt('obc', 'Backward class (OBC)', 'ಹಿಂದುಳಿದ ವರ್ಗ (OBC)', 'पिछड़ा वर्ग (OBC)'),
      opt('sc', 'Scheduled Caste (SC)', 'ಪರಿಶಿಷ್ಟ ಜಾತಿ (SC)', 'अनुसूचित जाति (SC)'),
      opt('st', 'Scheduled Tribe (ST)', 'ಪರಿಶಿಷ್ಟ ಪಂಗಡ (ST)', 'अनुसूचित जनजाति (ST)'),
    ],
  },
  {
    key: 'is_minority',
    kind: 'boolean',
    core: true,
    question: t(
      'Do you belong to a religious minority (Muslim, Christian, Sikh, Buddhist, Jain, Parsi)?',
      'ನೀವು ಧಾರ್ಮಿಕ ಅಲ್ಪಸಂಖ್ಯಾತರೇ (ಮುಸ್ಲಿಂ, ಕ್ರೈಸ್ತ, ಸಿಖ್, ಬೌದ್ಧ, ಜೈನ, ಪಾರ್ಸಿ)?',
      'क्या आप धार्मिक अल्पसंख्यक हैं (मुस्लिम, ईसाई, सिख, बौद्ध, जैन, पारसी)?',
    ),
    options: YES_NO,
  },
  {
    key: 'funding_deadline',
    kind: 'text',
    core: false,
    question: t('By what date do you need the money?', 'ನಿಮಗೆ ಯಾವ ದಿನಾಂಕದೊಳಗೆ ಹಣ ಬೇಕು?', 'आपको किस तारीख तक पैसे चाहिए?'),
    hint: t('Choose a date or tap Not sure if your timing is flexible.', 'ದಿನಾಂಕ ಆರಿಸಿ. ದಿನಾಂಕ ನಿಶ್ಚಿತವಿಲ್ಲದಿದ್ದರೆ ಖಚಿತವಿಲ್ಲ ಒತ್ತಿ.', 'तारीख चुनें। तारीख तय नहीं है तो पक्का नहीं पता दबाएँ।'),
  },
  {
    key: 'loan_amount',
    kind: 'number',
    core: true,
    min: 1000,
    max: 100_000_000,
    unit: 'rupees',
    question: t('How much money do you need?', 'ನಿಮಗೆ ಎಷ್ಟು ಹಣ ಬೇಕು?', 'आपको कितने पैसे चाहिए?'),
    hint: t('In rupees, for example 50000', 'ರೂಪಾಯಿಗಳಲ್ಲಿ, ಉದಾಹರಣೆ 50000', 'रुपये में, जैसे 50000'),
  },
  {
    key: 'loan_purpose',
    kind: 'enum',
    core: true,
    question: t('What is the money for?', 'ಹಣ ಯಾವುದಕ್ಕೆ?', 'पैसे किस लिए चाहिए?'),
    options: [
      opt('start', 'To start the business', 'ವ್ಯಾಪಾರ ಶುರು ಮಾಡಲು', 'कारोबार शुरू करने के लिए'),
      opt('machines', 'Machines or tools', 'ಯಂತ್ರಗಳು ಅಥವಾ ಉಪಕರಣಗಳು', 'मशीनें या औज़ार'),
      opt('stock', 'Stock or raw material', 'ಸರಕು ಅಥವಾ ಕಚ್ಚಾ ವಸ್ತು', 'माल या कच्चा सामान'),
      opt('expand', 'To grow (new shop, more space)', 'ವಿಸ್ತರಿಸಲು (ಹೊಸ ಅಂಗಡಿ, ಹೆಚ್ಚು ಜಾಗ)', 'बढ़ाने के लिए (नई दुकान, ज़्यादा जगह)'),
      opt('vehicle', 'A vehicle for the business', 'ವ್ಯಾಪಾರಕ್ಕೆ ವಾಹನ', 'कारोबार के लिए गाड़ी'),
      opt('repay_costly_loan', 'To repay a costly loan', 'ದುಬಾರಿ ಸಾಲ ತೀರಿಸಲು', 'महँगा कर्ज़ चुकाने के लिए'),
    ],
  },
  {
    key: 'loan_default',
    kind: 'boolean',
    core: true,
    question: t(
      'Has a bank ever said you did not repay a loan (default)?',
      'ನೀವು ಸಾಲ ತೀರಿಸಿಲ್ಲ (ಡೀಫಾಲ್ಟ್) ಎಂದು ಯಾವುದಾದರೂ ಬ್ಯಾಂಕ್ ಹೇಳಿದೆಯೇ?',
      'क्या किसी बैंक ने कभी कहा है कि आपने कर्ज़ नहीं चुकाया (डिफ़ॉल्ट)?',
    ),
    options: YES_NO,
  },
  {
    key: 'govt_scheme_loan_5y',
    kind: 'enum',
    core: false,
    question: t(
      'In the last 5 years, did you take a loan under a government scheme?',
      'ಕಳೆದ 5 ವರ್ಷಗಳಲ್ಲಿ ನೀವು ಸರ್ಕಾರಿ ಯೋಜನೆಯಡಿ ಸಾಲ ಪಡೆದಿದ್ದೀರಾ?',
      'पिछले 5 साल में क्या आपने किसी सरकारी योजना में कर्ज़ लिया?',
    ),
    options: [
      opt('none', 'No', 'ಇಲ್ಲ', 'नहीं'),
      opt('mudra_svanidhi_repaid', 'MUDRA or SVANidhi, fully repaid', 'ಮುದ್ರಾ ಅಥವಾ ಸ್ವನಿಧಿ, ಪೂರ್ತಿ ತೀರಿಸಿದ್ದೇನೆ', 'मुद्रा या स्वनिधि, पूरा चुका दिया'),
      opt('mudra_svanidhi_running', 'MUDRA or SVANidhi, still repaying', 'ಮುದ್ರಾ ಅಥವಾ ಸ್ವನಿಧಿ, ಇನ್ನೂ ಕಟ್ಟುತ್ತಿದ್ದೇನೆ', 'मुद्रा या स्वनिधि, अभी चुका रहे हैं'),
      opt('other_scheme', 'Another scheme (PMEGP, a corporation loan…)', 'ಬೇರೆ ಯೋಜನೆ (PMEGP, ನಿಗಮದ ಸಾಲ…)', 'कोई और योजना (PMEGP, निगम का कर्ज़…)'),
    ],
  },
  {
    key: 'govt_employee_family',
    kind: 'boolean',
    core: false,
    question: t(
      'Does anyone in your family have a government job?',
      'ನಿಮ್ಮ ಕುಟುಂಬದಲ್ಲಿ ಯಾರಾದರೂ ಸರ್ಕಾರಿ ನೌಕರಿಯಲ್ಲಿದ್ದಾರೆಯೇ?',
      'क्या आपके परिवार में किसी की सरकारी नौकरी है?',
    ),
    options: YES_NO,
  },
  {
    key: 'existing_loans',
    kind: 'loans',
    core: true,
    informational: true,
    question: t(
      'Do you have any loans now? Add each one: from whom, how much, and the interest.',
      'ಈಗ ನಿಮಗೆ ಯಾವುದಾದರೂ ಸಾಲ ಇದೆಯೇ? ಪ್ರತಿಯೊಂದನ್ನೂ ಸೇರಿಸಿ: ಯಾರಿಂದ, ಎಷ್ಟು, ಮತ್ತು ಬಡ್ಡಿ.',
      'क्या अभी आप पर कोई कर्ज़ है? हर एक जोड़ें: किससे, कितना, और ब्याज।',
    ),
    hint: t(
      'Moneylender, SHG, bank, microfinance, family. We show what each really costs you in a year.',
      'ಲೇವಾದೇವಿಗಾರ, ಸ್ವಸಹಾಯ ಸಂಘ, ಬ್ಯಾಂಕ್, ಮೈಕ್ರೋಫೈನಾನ್ಸ್, ಕುಟುಂಬ. ಪ್ರತಿಯೊಂದಕ್ಕೆ ವರ್ಷಕ್ಕೆ ನಿಜವಾಗಿ ಎಷ್ಟು ಖರ್ಚು ಎಂದು ತೋರಿಸುತ್ತೇವೆ.',
      'साहूकार, स्वयं सहायता समूह, बैंक, माइक्रोफ़ाइनेंस, परिवार। हम दिखाएँगे कि हर एक आपको साल में असल में कितने का पड़ता है।',
    ),
  },
  {
    key: 'heard_of_schemes',
    kind: 'text',
    core: false,
    informational: true,
    question: t(
      'Which government schemes have you heard of, and from whom?',
      'ನೀವು ಯಾವ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ ಬಗ್ಗೆ ಕೇಳಿದ್ದೀರಿ, ಮತ್ತು ಯಾರಿಂದ?',
      'आपने किन सरकारी योजनाओं के बारे में सुना है, और किससे?',
    ),
    hint: t('Say "none" if you have not heard of any', 'ಯಾವುದೂ ಕೇಳಿಲ್ಲದಿದ್ದರೆ "ಇಲ್ಲ" ಎನ್ನಿ', 'किसी के बारे में नहीं सुना तो "नहीं" लिखें'),
  },
  {
    key: 'last_loan_attempt',
    kind: 'text',
    core: false,
    informational: true,
    question: t(
      'Did you try for a loan before? Where did it get stuck?',
      'ಹಿಂದೆ ಸಾಲಕ್ಕೆ ಪ್ರಯತ್ನಿಸಿದ್ದೀರಾ? ಎಲ್ಲಿ ನಿಂತುಹೋಯಿತು?',
      'क्या आपने पहले कर्ज़ के लिए कोशिश की? कहाँ अटका?',
    ),
    hint: t('Say "no" if you have not tried', 'ಪ್ರಯತ್ನಿಸಿಲ್ಲದಿದ್ದರೆ "ಇಲ್ಲ" ಎನ್ನಿ', 'कोशिश नहीं की तो "नहीं" लिखें'),
  },

  // Asked only when a scheme's result depends on them.
  {
    key: 'family_trade',
    kind: 'boolean',
    core: false,
    question: t(
      'Did you learn this trade in your family or from a traditional master (guru)?',
      'ಈ ಕಸುಬನ್ನು ನಿಮ್ಮ ಕುಟುಂಬದಲ್ಲಿ ಅಥವಾ ಸಾಂಪ್ರದಾಯಿಕ ಗುರುವಿನಿಂದ ಕಲಿತಿದ್ದೀರಾ?',
      'क्या आपने यह काम अपने परिवार में या किसी पारंपरिक गुरु से सीखा?',
    ),
    options: YES_NO,
  },
  {
    key: 'vendor_proof',
    kind: 'boolean',
    core: false,
    question: t(
      'Do you have a vending certificate or ID card from the town, or a letter from the town council?',
      'ಪಟ್ಟಣದಿಂದ ಮಾರಾಟ ಪ್ರಮಾಣಪತ್ರ ಅಥವಾ ಗುರುತಿನ ಚೀಟಿ, ಅಥವಾ ನಗರ ಸಭೆಯಿಂದ ಪತ್ರ ಇದೆಯೇ?',
      'क्या आपके पास नगर से वेंडिंग प्रमाणपत्र या पहचान पत्र, या नगर परिषद का पत्र है?',
    ),
    options: YES_NO,
  },
  {
    key: 'first_business',
    kind: 'boolean',
    core: false,
    question: t('Is this your first business?', 'ಇದು ನಿಮ್ಮ ಮೊದಲ ವ್ಯಾಪಾರವೇ?', 'क्या यह आपका पहला कारोबार है?'),
    options: YES_NO,
  },
  {
    key: 'education',
    kind: 'enum',
    core: false,
    question: t('How far did you study?', 'ನೀವು ಎಷ್ಟು ಓದಿದ್ದೀರಿ?', 'आपने कहाँ तक पढ़ाई की?'),
    options: [
      opt('below_8', 'Below 8th class', '8ನೇ ತರಗತಿಗಿಂತ ಕಡಿಮೆ', '8वीं से कम'),
      opt('8th', '8th pass', '8ನೇ ತರಗತಿ ಪಾಸ್', '8वीं पास'),
      opt('10th', '10th pass', '10ನೇ ತರಗತಿ ಪಾಸ್', '10वीं पास'),
      opt('12th', '12th pass or more', '12ನೇ ತರಗತಿ ಅಥವಾ ಹೆಚ್ಚು', '12वीं पास या ज़्यादा'),
    ],
  },
  {
    key: 'family_income',
    kind: 'number',
    core: false,
    min: 0,
    max: 100_000_000,
    unit: 'rupees',
    question: t(
      "What is your whole family's income in a year?",
      'ನಿಮ್ಮ ಇಡೀ ಕುಟುಂಬದ ವರ್ಷದ ಆದಾಯ ಎಷ್ಟು?',
      'आपके पूरे परिवार की साल भर की आमदनी कितनी है?',
    ),
    hint: t('In rupees, roughly', 'ರೂಪಾಯಿಗಳಲ್ಲಿ, ಸುಮಾರು', 'रुपये में, लगभग'),
  },
  {
    key: 'got_govt_subsidy_before',
    kind: 'boolean',
    core: false,
    question: t(
      'Has your business ever received a government subsidy?',
      'ನಿಮ್ಮ ವ್ಯಾಪಾರಕ್ಕೆ ಎಂದಾದರೂ ಸರ್ಕಾರಿ ಸಬ್ಸಿಡಿ ಸಿಕ್ಕಿದೆಯೇ?',
      'क्या आपके कारोबार को कभी सरकारी सब्सिडी मिली है?',
    ),
    options: YES_NO,
  },
  {
    key: 'mudra_tarun_repaid',
    kind: 'boolean',
    core: false,
    question: t(
      'Have you taken and fully repaid a MUDRA Tarun loan (₹5–10 lakh) before?',
      'ಹಿಂದೆ ಮುದ್ರಾ ತರುಣ್ ಸಾಲ (₹5–10 ಲಕ್ಷ) ಪಡೆದು ಪೂರ್ತಿ ತೀರಿಸಿದ್ದೀರಾ?',
      'क्या आपने पहले मुद्रा तरुण कर्ज़ (₹5–10 लाख) लेकर पूरा चुकाया है?',
    ),
    options: YES_NO,
  },

  // Phase 6 follow-ups. Each is asked only when a scheme's result depends on it (the scheme rules use `when`
  // so, for example, the backward-class category is only asked of backward-class applicants).
  {
    key: 'bc_category',
    kind: 'enum',
    core: false,
    askIf: (f) => f.social_category === 'obc',
    question: t(
      'Which backward-class category (pravarga) is on your caste certificate?',
      'ನಿಮ್ಮ ಜಾತಿ ಪ್ರಮಾಣಪತ್ರದಲ್ಲಿ ಯಾವ ಹಿಂದುಳಿದ ವರ್ಗದ ಪ್ರವರ್ಗ ಇದೆ?',
      'आपके जाति प्रमाणपत्र पर कौन सी पिछड़ा वर्ग श्रेणी (प्रवर्ग) लिखी है?',
    ),
    hint: t(
      'Karnataka corporations use these categories. Skip if you are not sure.',
      'ಕರ್ನಾಟಕದ ನಿಗಮಗಳು ಈ ಪ್ರವರ್ಗಗಳನ್ನು ಬಳಸುತ್ತವೆ. ಖಚಿತವಿಲ್ಲದಿದ್ದರೆ ಬಿಟ್ಟುಬಿಡಿ.',
      'कर्नाटक के निगम इन श्रेणियों का इस्तेमाल करते हैं। पक्का न पता हो तो छोड़ दें।',
    ),
    options: [
      opt('cat_1', 'Category 1', 'ಪ್ರವರ್ಗ-1', 'प्रवर्ग-1'),
      opt('cat_2a', 'Category 2A', 'ಪ್ರವರ್ಗ-2ಎ', 'प्रवर्ग-2ए'),
      opt('cat_2b', 'Category 2B', 'ಪ್ರವರ್ಗ-2ಬಿ', 'प्रवर्ग-2बी'),
      opt('cat_3a', 'Category 3A', 'ಪ್ರವರ್ಗ-3ಎ', 'प्रवर्ग-3ए'),
      opt('cat_3b', 'Category 3B', 'ಪ್ರವರ್ಗ-3ಬಿ', 'प्रवर्ग-3बी'),
    ],
  },
  {
    key: 'bc_own_corporation',
    kind: 'boolean',
    core: false,
    askIf: (f) => f.social_category === 'obc',
    question: t(
      'Is your community one of these: Vishwakarma, Uppara, Ambiga, Savita, Madivala, a nomadic or semi-nomadic community, Vokkaliga, Lingayat, Kadugolla, Maratha, Tigala, Ganiga, Kumbara, Hadapada, Kodava or Idiga?',
      'ನಿಮ್ಮ ಸಮುದಾಯ ಇವುಗಳಲ್ಲಿ ಒಂದೇ: ವಿಶ್ವಕರ್ಮ, ಉಪ್ಪಾರ, ಅಂಬಿಗ, ಸವಿತಾ, ಮಡಿವಾಳ, ಅಲೆಮಾರಿ ಅಥವಾ ಅರೆ ಅಲೆಮಾರಿ, ಒಕ್ಕಲಿಗ, ಲಿಂಗಾಯತ, ಕಾಡುಗೊಲ್ಲ, ಮರಾಠ, ತಿಗಳ, ಗಾಣಿಗ, ಕುಂಬಾರ, ಹಡಪದ, ಕೊಡವ ಅಥವಾ ಈಡಿಗ?',
      'क्या आपका समुदाय इनमें से एक है: विश्वकर्मा, उप्पार, अंबिग, सविता, मडिवाल, घुमंतू या अर्ध-घुमंतू, वोक्कलिगा, लिंगायत, काडुगोल्ला, मराठा, तिगला, गाणिगा, कुंबार, हडपद, कोडव या ईडिगा?',
    ),
    hint: t(
      'These communities have their own development corporations, so the Devaraj Urs corporation does not serve them.',
      'ಈ ಸಮುದಾಯಗಳಿಗೆ ಅವರದೇ ಅಭಿವೃದ್ಧಿ ನಿಗಮಗಳಿವೆ, ಆದ್ದರಿಂದ ದೇವರಾಜ ಅರಸು ನಿಗಮ ಇವರಿಗೆ ಸೌಲಭ್ಯ ನೀಡುವುದಿಲ್ಲ.',
      'इन समुदायों के अपने विकास निगम हैं, इसलिए देवराज अरसु निगम इन्हें सुविधा नहीं देता।',
    ),
    options: YES_NO,
  },
  {
    key: 'minority_religion',
    kind: 'enum',
    core: false,
    askIf: (f) => f.is_minority === true,
    question: t('Which religion do you follow?', 'ನೀವು ಯಾವ ಧರ್ಮವನ್ನು ಅನುಸರಿಸುತ್ತೀರಿ?', 'आप किस धर्म को मानते हैं?'),
    hint: t(
      'Karnataka has a separate corporation for Christians, so this decides which office serves you. Used only to match schemes.',
      'ಕ್ರೈಸ್ತರಿಗೆ ಕರ್ನಾಟಕದಲ್ಲಿ ಪ್ರತ್ಯೇಕ ನಿಗಮವಿದೆ, ಆದ್ದರಿಂದ ಯಾವ ಕಚೇರಿ ನಿಮಗೆ ಸೇವೆ ನೀಡುತ್ತದೆ ಎಂದು ಇದು ತಿಳಿಸುತ್ತದೆ. ಯೋಜನೆ ಹೊಂದಿಸಲು ಮಾತ್ರ ಬಳಸುತ್ತೇವೆ.',
      'कर्नाटक में ईसाइयों के लिए अलग निगम है, इसलिए इससे तय होता है कि कौन सा दफ़्तर आपकी मदद करेगा। सिर्फ़ योजना मिलाने के लिए इस्तेमाल होता है।',
    ),
    options: [
      opt('muslim', 'Muslim', 'ಮುಸ್ಲಿಂ', 'मुस्लिम'),
      opt('christian', 'Christian', 'ಕ್ರೈಸ್ತ', 'ईसाई'),
      opt('sikh', 'Sikh', 'ಸಿಖ್', 'सिख'),
      opt('buddhist', 'Buddhist', 'ಬೌದ್ಧ', 'बौद्ध'),
      opt('jain', 'Jain', 'ಜೈನ', 'जैन'),
      opt('parsi', 'Parsi', 'ಪಾರ್ಸಿ', 'पारसी'),
    ],
  },
  {
    key: 'corporation_benefit_before',
    kind: 'enum',
    core: false,
    question: t(
      'Have you or anyone in your family already got a loan or subsidy from the development corporation for your community (for example the Ambedkar, Valmiki, Devaraj Urs or Minorities corporation)?',
      'ನೀವು ಅಥವಾ ನಿಮ್ಮ ಕುಟುಂಬದ ಯಾರಾದರೂ ನಿಮ್ಮ ಸಮುದಾಯದ ಅಭಿವೃದ್ಧಿ ನಿಗಮದಿಂದ (ಉದಾ: ಅಂಬೇಡ್ಕರ್, ವಾಲ್ಮೀಕಿ, ದೇವರಾಜ ಅರಸು ಅಥವಾ ಅಲ್ಪಸಂಖ್ಯಾತರ ನಿಗಮ) ಈಗಾಗಲೇ ಸಾಲ ಅಥವಾ ಸಹಾಯಧನ ಪಡೆದಿದ್ದೀರಾ?',
      'क्या आपको या आपके परिवार में किसी को आपके समुदाय के विकास निगम (जैसे अंबेडकर, वाल्मीकि, देवराज अरसु या अल्पसंख्यक निगम) से पहले ही कर्ज़ या सब्सिडी मिल चुकी है?',
    ),
    hint: t(
      'Education loans do not count.',
      'ಶಿಕ್ಷಣ ಸಾಲಗಳು ಲೆಕ್ಕಕ್ಕೆ ಬರುವುದಿಲ್ಲ.',
      'पढ़ाई के कर्ज़ नहीं गिने जाते।',
    ),
    options: [
      opt('no', 'No, never', 'ಇಲ್ಲ, ಎಂದೂ ಇಲ್ಲ', 'नहीं, कभी नहीं'),
      opt('within_5y', 'Yes, in the last 5 years', 'ಹೌದು, ಕಳೆದ 5 ವರ್ಷಗಳಲ್ಲಿ', 'हाँ, पिछले 5 साल में'),
      opt('over_5y', 'Yes, more than 5 years ago', 'ಹೌದು, 5 ವರ್ಷಕ್ಕಿಂತ ಹಿಂದೆ', 'हाँ, 5 साल से पहले'),
    ],
  },
  {
    key: 'driving_licence',
    kind: 'boolean',
    core: false,
    askIf: (f) => f.loan_purpose === 'vehicle',
    question: t(
      'Do you have a driving licence for the vehicle you want to buy?',
      'ನೀವು ಖರೀದಿಸಬೇಕಾದ ವಾಹನಕ್ಕೆ ಚಾಲನಾ ಪರವಾನಗಿ ಇದೆಯೇ?',
      'जो गाड़ी आप ख़रीदना चाहते हैं, क्या उसका ड्राइविंग लाइसेंस आपके पास है?',
    ),
    options: YES_NO,
  },
  {
    key: 'shg_member',
    kind: 'boolean',
    core: false,
    question: t(
      'Are you a member of a self-help group (SHG), such as a Stree Shakti or Sanjeevini group?',
      'ನೀವು ಸ್ತ್ರೀಶಕ್ತಿ ಅಥವಾ ಸಂಜೀವಿನಿಯಂತಹ ಸ್ವಸಹಾಯ ಸಂಘದ ಸದಸ್ಯರೇ?',
      'क्या आप स्त्री शक्ति या संजीवनी जैसे किसी स्वयं सहायता समूह (SHG) की सदस्य हैं?',
    ),
    options: YES_NO,
  },
  {
    key: 'safai_karamchari',
    kind: 'boolean',
    core: false,
    askIf: sanitationWorkMentioned,
    question: t(
      'Do you, or the family member you depend on, do sanitation work or waste picking, or were you identified as a manual scavenger?',
      'ನೀವು ಅಥವಾ ನೀವು ಅವಲಂಬಿಸಿರುವ ಕುಟುಂಬದ ಸದಸ್ಯರು ನೈರ್ಮಲ್ಯ ಕೆಲಸ ಅಥವಾ ಕಸ ಆಯುವ ಕೆಲಸ ಮಾಡುತ್ತೀರಾ, ಅಥವಾ ಮ್ಯಾನುಯಲ್ ಸ್ಕ್ಯಾವೆಂಜರ್ ಎಂದು ಗುರುತಿಸಲ್ಪಟ್ಟಿದ್ದೀರಾ?',
      'क्या आप, या जिस परिवार के सदस्य पर आप निर्भर हैं, सफ़ाई का काम या कचरा बीनने का काम करते हैं, या हाथ से मैला ढोने वाले के रूप में पहचाने गए हैं?',
    ),
    hint: t(
      'A national corporation gives loans for this group and their families. Used only to match schemes.',
      'ಈ ಗುಂಪು ಮತ್ತು ಅವರ ಕುಟುಂಬಗಳಿಗೆ ರಾಷ್ಟ್ರೀಯ ನಿಗಮವೊಂದು ಸಾಲ ನೀಡುತ್ತದೆ. ಯೋಜನೆ ಹೊಂದಿಸಲು ಮಾತ್ರ ಬಳಸುತ್ತೇವೆ.',
      'इस समूह और उनके परिवारों को एक राष्ट्रीय निगम कर्ज़ देता है। सिर्फ़ योजना मिलाने के लिए इस्तेमाल होता है।',
    ),
    options: YES_NO,
  },
  {
    key: 'food_processing',
    kind: 'boolean',
    core: false,
    askIf: (f) => f.activity_sector === 'manufacturing' || f.activity_sector === 'agri_allied',
    question: t(
      'Does your business make or process food (pickles, papad, bakery, flour, spices, oil, milk products…)?',
      'ನಿಮ್ಮ ವ್ಯಾಪಾರ ಆಹಾರ ತಯಾರಿಸುತ್ತದೆಯೇ ಅಥವಾ ಸಂಸ್ಕರಿಸುತ್ತದೆಯೇ (ಉಪ್ಪಿನಕಾಯಿ, ಹಪ್ಪಳ, ಬೇಕರಿ, ಹಿಟ್ಟು, ಮಸಾಲೆ, ಎಣ್ಣೆ, ಹಾಲಿನ ಉತ್ಪನ್ನಗಳು…)?',
      'क्या आपका कारोबार खाने की चीज़ें बनाता या प्रोसेस करता है (अचार, पापड़, बेकरी, आटा, मसाले, तेल, दूध से बनी चीज़ें…)?',
    ),
    options: YES_NO,
  },
  {
    key: 'workers',
    kind: 'number',
    core: false,
    min: 0,
    max: 100_000,
    question: t(
      'How many people work in your business, not counting you?',
      'ನಿಮ್ಮನ್ನು ಬಿಟ್ಟು, ನಿಮ್ಮ ವ್ಯಾಪಾರದಲ್ಲಿ ಎಷ್ಟು ಜನ ಕೆಲಸ ಮಾಡುತ್ತಾರೆ?',
      'आपको छोड़कर, आपके कारोबार में कितने लोग काम करते हैं?',
    ),
    hint: t('None: enter 0', 'ಯಾರೂ ಇಲ್ಲ: 0 ನಮೂದಿಸಿ', 'कोई नहीं: 0 डालें'),
  },
  {
    key: 'family_got_pmfme',
    kind: 'boolean',
    core: false,
    question: t(
      'Has your husband or wife, or one of your children, already got PMFME help for a food unit?',
      'ನಿಮ್ಮ ಪತಿ ಅಥವಾ ಪತ್ನಿ, ಅಥವಾ ನಿಮ್ಮ ಮಕ್ಕಳಲ್ಲಿ ಯಾರಾದರೂ ಆಹಾರ ಘಟಕಕ್ಕೆ ಈಗಾಗಲೇ PMFME ನೆರವು ಪಡೆದಿದ್ದಾರೆಯೇ?',
      'क्या आपके पति या पत्नी, या आपके किसी बच्चे को खाद्य इकाई के लिए पहले ही PMFME की मदद मिल चुकी है?',
    ),
    options: YES_NO,
  },
  {
    key: 'odop_product',
    kind: 'boolean',
    core: false,
    question: t(
      "Is your product your district's 'One District One Product' (ODOP) item?",
      "ನಿಮ್ಮ ಉತ್ಪನ್ನ ನಿಮ್ಮ ಜಿಲ್ಲೆಯ 'ಒಂದು ಜಿಲ್ಲೆ ಒಂದು ಉತ್ಪನ್ನ' (ODOP) ವಸ್ತುವೇ?",
      "क्या आपका उत्पाद आपके ज़िले का 'एक ज़िला एक उत्पाद' (ODOP) है?",
    ),
    hint: t(
      'For example ragi in some districts, or jaggery. The District Industries Centre can tell you.',
      'ಉದಾಹರಣೆಗೆ ಕೆಲವು ಜಿಲ್ಲೆಗಳಲ್ಲಿ ರಾಗಿ, ಅಥವಾ ಬೆಲ್ಲ. ಜಿಲ್ಲಾ ಕೈಗಾರಿಕಾ ಕೇಂದ್ರ ತಿಳಿಸುತ್ತದೆ.',
      'जैसे कुछ ज़िलों में रागी, या गुड़। ज़िला उद्योग केंद्र बता सकता है।',
    ),
    options: YES_NO,
  },
  {
    key: 'expansion_25pct',
    kind: 'boolean',
    core: false,
    askIf: running,
    question: t(
      'Will this new investment add at least a quarter of what your unit\'s land, building and machines first cost?',
      'ಈ ಹೊಸ ಹೂಡಿಕೆ ನಿಮ್ಮ ಘಟಕದ ಭೂಮಿ, ಕಟ್ಟಡ ಮತ್ತು ಯಂತ್ರಗಳ ಮೂಲ ವೆಚ್ಚದ ಕನಿಷ್ಠ ಕಾಲು ಭಾಗದಷ್ಟು ಇರುತ್ತದೆಯೇ?',
      'क्या यह नया निवेश आपकी इकाई की ज़मीन, इमारत और मशीनों की शुरुआती लागत का कम से कम एक चौथाई होगा?',
    ),
    hint: t(
      'For example: machines first cost ₹4 lakh, and you will add ₹1 lakh or more.',
      'ಉದಾಹರಣೆ: ಯಂತ್ರಗಳ ಮೂಲ ವೆಚ್ಚ ₹4 ಲಕ್ಷ, ನೀವು ₹1 ಲಕ್ಷ ಅಥವಾ ಹೆಚ್ಚು ಸೇರಿಸುತ್ತೀರಿ.',
      'जैसे: मशीनें ₹4 लाख की थीं, और आप ₹1 लाख या ज़्यादा जोड़ेंगे।',
    ),
    options: YES_NO,
  },
  {
    key: 'ip_excluded_activity',
    kind: 'boolean',
    core: false,
    askIf: (f) => f.activity_sector === 'manufacturing',
    question: t(
      'Is your unit one of these: sawmill, beedi or tobacco, firecrackers, brick kiln, popcorn, vermicompost, jaggery (without FSSAI) or coffee roasting?',
      'ನಿಮ್ಮ ಘಟಕ ಇವುಗಳಲ್ಲಿ ಒಂದೇ: ಮರ ಕೊಯ್ಯುವ ಮಿಲ್, ಬೀಡಿ ಅಥವಾ ತಂಬಾಕು, ಪಟಾಕಿ, ಇಟ್ಟಿಗೆ ಗೂಡು, ಪಾಪ್‌ಕಾರ್ನ್, ಎರೆಹುಳು ಗೊಬ್ಬರ, ಬೆಲ್ಲ (FSSAI ಇಲ್ಲದೆ) ಅಥವಾ ಕಾಫಿ ಹುರಿಯುವಿಕೆ?',
      'क्या आपकी इकाई इनमें से एक है: आरा मिल, बीड़ी या तंबाकू, पटाखे, ईंट भट्ठा, पॉपकॉर्न, केंचुआ खाद, गुड़ (FSSAI के बिना) या कॉफ़ी भूनना?',
    ),
    options: YES_NO,
  },
  // Phase 6 groups. Saathi fills these from the group's records when the leader sets the group up; they are asked only of a
  // group whose records left them out. A person never has applicant_type, so none of these is ever asked of a person.
  {
    key: 'applicant_type',
    kind: 'enum',
    core: false,
    askIf: () => false,
    question: t('Who is applying?', 'ಯಾರು ಅರ್ಜಿ ಸಲ್ಲಿಸುತ್ತಿದ್ದಾರೆ?', 'कौन आवेदन कर रहा है?'),
    options: [opt('person', 'One person', 'ಒಬ್ಬ ವ್ಯಕ್ತಿ', 'एक व्यक्ति'), opt('group', 'A group', 'ಒಂದು ಸಂಘ', 'एक समूह')],
  },
  {
    key: 'group_kind',
    kind: 'enum',
    core: false,
    askIf: () => false,
    question: t('What kind of group is it?', 'ಇದು ಯಾವ ರೀತಿಯ ಸಂಘ?', 'यह किस तरह का समूह है?'),
    options: [
      opt('shg', 'Self-help group (SHG)', 'ಸ್ವಸಹಾಯ ಸಂಘ', 'स्वयं सहायता समूह'),
      opt('enterprise', 'Group enterprise', 'ಸಂಘದ ಉದ್ಯಮ', 'समूह उद्यम'),
    ],
  },
  {
    key: 'group_months_active',
    kind: 'number',
    core: false,
    askIf: (f) => f.applicant_type === 'group',
    min: 0,
    max: 600,
    question: t('For how many months has the group been meeting and saving?', 'ಸಂಘ ಎಷ್ಟು ತಿಂಗಳಿಂದ ಸಭೆ ಸೇರಿ ಉಳಿತಾಯ ಮಾಡುತ್ತಿದೆ?', 'समूह कितने महीनों से बैठक और बचत कर रहा है?'),
  },
  {
    key: 'group_members',
    kind: 'number',
    core: false,
    askIf: (f) => f.applicant_type === 'group',
    min: 2,
    max: 500,
    question: t('How many members does the group have?', 'ಸಂಘದಲ್ಲಿ ಎಷ್ಟು ಸದಸ್ಯರಿದ್ದಾರೆ?', 'समूह में कितने सदस्य हैं?'),
  },
  {
    key: 'group_meets_regularly',
    kind: 'boolean',
    core: false,
    askIf: (f) => f.applicant_type === 'group',
    question: t('Does the group meet at least once a month?', 'ಸಂಘ ತಿಂಗಳಿಗೆ ಕನಿಷ್ಠ ಒಮ್ಮೆ ಸಭೆ ಸೇರುತ್ತದೆಯೇ?', 'क्या समूह महीने में कम से कम एक बार मिलता है?'),
    options: YES_NO,
  },
  {
    key: 'group_books_updated',
    kind: 'boolean',
    core: false,
    askIf: (f) => f.applicant_type === 'group',
    question: t('Are the group\'s books up to date?', 'ಸಂಘದ ಲೆಕ್ಕ ಪುಸ್ತಕಗಳು ಸರಿಯಾಗಿ ಬರೆಯಲ್ಪಟ್ಟಿವೆಯೇ?', 'क्या समूह की किताबें अद्यतन हैं?'),
    options: YES_NO,
  },
  {
    key: 'group_internal_lending',
    kind: 'boolean',
    core: false,
    askIf: (f) => f.applicant_type === 'group',
    question: t('Does the group lend its savings to members?', 'ಸಂಘ ತನ್ನ ಉಳಿತಾಯವನ್ನು ಸದಸ್ಯರಿಗೆ ಸಾಲ ಕೊಡುತ್ತದೆಯೇ?', 'क्या समूह अपनी बचत से सदस्यों को कर्ज़ देता है?'),
    options: YES_NO,
  },
];

// Interview order: as listed in FACT_KEYS.
const ORDER = new Map<FactKey, number>(FACT_KEYS.map((k, i) => [k, i]));
FACTS.sort((a, b) => ORDER.get(a.key)! - ORDER.get(b.key)!);

export const FACT_BY_KEY = new Map(FACTS.map((f) => [f.key, f]));

export function factDef(key: FactKey): FactDef {
  const def = FACT_BY_KEY.get(key);
  if (!def) throw new Error(`Unknown fact ${key}`);
  return def;
}

/**
 * Turns an answer into the stored value, or explains why it can't be used.
 * Accepts strings for every kind, because answers come from forms and from the agent.
 */
export function parseFactValue(key: FactKey, raw: unknown): { ok: true; value: FactValue } | { ok: false; error: string } {
  const def = factDef(key);
  if (key === 'funding_deadline') {
    if (typeof raw !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return { ok: false, error: 'expected a date (YYYY-MM-DD)' };
    const date = new Date(raw);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== raw) return { ok: false, error: 'invalid date' };
  }
  switch (def.kind) {
    case 'boolean': {
      if (typeof raw === 'boolean') return { ok: true, value: raw };
      if (raw === 'true' || raw === 'yes') return { ok: true, value: true };
      if (raw === 'false' || raw === 'no') return { ok: true, value: false };
      return { ok: false, error: 'expected yes or no' };
    }
    case 'number': {
      const n = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw.replace(/[,\s₹]/g, '')) : NaN;
      if (!Number.isFinite(n)) return { ok: false, error: 'expected a number' };
      if (def.min !== undefined && n < def.min) return { ok: false, error: `must be at least ${def.min}` };
      if (def.max !== undefined && n > def.max) return { ok: false, error: `must be at most ${def.max}` };
      return { ok: true, value: Math.round(n) };
    }
    case 'enum': {
      const value = String(raw);
      if (!def.options?.some((o) => o.value === value)) {
        return { ok: false, error: `expected one of: ${def.options?.map((o) => o.value).join(', ')}` };
      }
      return { ok: true, value };
    }
    case 'loans':
      return raw === true || raw === 'true' || raw === 'done' ? { ok: true, value: true } : { ok: false, error: 'say done when all loans are added' };
    case 'text': {
      const value = typeof raw === 'string' ? raw.trim().slice(0, 500) : '';
      if (!value) return { ok: false, error: 'expected some text' };
      return { ok: true, value };
    }
  }
}

/** The answer, as the applicant would read it, in their language. */
export function displayValue(key: FactKey, value: FactValue, language: keyof Text): string {
  const def = factDef(key);
  if (def.options) {
    const option = def.options.find((o) => o.value === String(value));
    if (option) return option.label[language];
  }
  if (def.unit === 'rupees' && typeof value === 'number') return `₹${value.toLocaleString('en-IN')}`;
  return String(value);
}

// ---------------------------------------------------------------------------
// Phase 6 groups: questions about one person (age, gender, caste, religion) are not asked of a group. A women-only group
// has gender filled as female and an SHG has shg_member filled as true; a scheme that needs a person's answer the group
// can't give stays a "maybe" no one is asked about, so it is not shown (see buildResults).
export const PERSON_ONLY_FACTS: FactKey[] = ['age', 'gender', 'social_category', 'is_minority'];
export const isGroupApplicant = (f: Facts) => f.applicant_type === 'group';
for (const key of PERSON_ONLY_FACTS) {
  const def = FACT_BY_KEY.get(key)!;
  const own = def.askIf;
  def.askIf = (f) => !isGroupApplicant(f) && (own?.(f) ?? true);
}
