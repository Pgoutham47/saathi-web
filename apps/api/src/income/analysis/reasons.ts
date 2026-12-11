import type { Text } from '../../profile/facts.js';

/**
 * The plain reasons behind a trust level, in Kannada, Hindi and English, written here once so the applicant's screen,
 * the application file and the lender all say the same thing.
 * The Kannada and Hindi texts need checking by a native speaker before launch.
 */

export type Tone = 'ok' | 'warn' | 'bad' | 'info';
export type ReasonValues = Record<string, string | number>;

export interface Reason {
  id: string;
  tone: Tone;
  values: ReasonValues;
  text: Text;
}

const T: Record<string, Text> = {
  source_signed: {
    en: "{bank} e-statement: the bank's digital signature checks out",
    kn: '{bank} ಇ-ಸ್ಟೇಟ್‌ಮೆಂಟ್: ಬ್ಯಾಂಕಿನ ಡಿಜಿಟಲ್ ಸಹಿ ಸರಿಯಾಗಿದೆ',
    hi: '{bank} ई-स्टेटमेंट: बैंक के डिजिटल हस्ताक्षर सही हैं',
  },
  source_signed_unchecked: {
    en: '{bank} e-statement is signed by "{signer}", but we could not confirm the certificate belongs to the bank',
    kn: '{bank} ಇ-ಸ್ಟೇಟ್‌ಮೆಂಟ್‌ಗೆ "{signer}" ಸಹಿ ಇದೆ, ಆದರೆ ಆ ಪ್ರಮಾಣಪತ್ರ ಬ್ಯಾಂಕಿನದ್ದೇ ಎಂದು ಖಚಿತಪಡಿಸಲು ಆಗಲಿಲ್ಲ',
    hi: '{bank} ई-स्टेटमेंट पर "{signer}" के हस्ताक्षर हैं, पर यह पक्का नहीं हो सका कि प्रमाणपत्र बैंक का ही है',
  },
  signature_broken: {
    en: '{bank} statement was changed after the bank signed it: it cannot be used',
    kn: 'ಬ್ಯಾಂಕ್ ಸಹಿ ಮಾಡಿದ ನಂತರ {bank} ಸ್ಟೇಟ್‌ಮೆಂಟ್ ಬದಲಾಗಿದೆ: ಇದನ್ನು ಬಳಸಲು ಆಗುವುದಿಲ್ಲ',
    hi: 'बैंक के हस्ताक्षर के बाद {bank} स्टेटमेंट बदला गया है: इसे इस्तेमाल नहीं किया जा सकता',
  },
  source_unsigned: {
    en: '{bank} statement has no digital signature from the bank, so it could have been changed. The signed PDF from net banking is better.',
    kn: '{bank} ಸ್ಟೇಟ್‌ಮೆಂಟ್‌ಗೆ ಬ್ಯಾಂಕಿನ ಡಿಜಿಟಲ್ ಸಹಿ ಇಲ್ಲ, ಹಾಗಾಗಿ ಬದಲಾಗಿರಬಹುದು. ನೆಟ್ ಬ್ಯಾಂಕಿಂಗ್‌ನ ಸಹಿ ಇರುವ PDF ಉತ್ತಮ.',
    hi: '{bank} स्टेटमेंट पर बैंक के डिजिटल हस्ताक्षर नहीं हैं, इसलिए इसे बदला जा सकता था। नेट बैंकिंग वाली हस्ताक्षरित PDF बेहतर है।',
  },
  source_upi_only: {
    en: 'Only a {app} statement: add a bank statement to check it against',
    kn: '{app} ಸ್ಟೇಟ್‌ಮೆಂಟ್ ಮಾತ್ರ ಇದೆ: ಹೋಲಿಸಿ ನೋಡಲು ಬ್ಯಾಂಕ್ ಸ್ಟೇಟ್‌ಮೆಂಟ್ ಸೇರಿಸಿ',
    hi: 'सिर्फ़ {app} स्टेटमेंट है: मिलान के लिए बैंक स्टेटमेंट जोड़ें',
  },
  edited_with: {
    en: 'The PDF was saved again with an editing tool ({tool})',
    kn: 'PDF ಅನ್ನು ಎಡಿಟ್ ಮಾಡುವ ಸಾಧನದಲ್ಲಿ ({tool}) ಮತ್ತೆ ಉಳಿಸಲಾಗಿದೆ',
    hi: 'PDF को एडिटिंग टूल ({tool}) में दोबारा सेव किया गया है',
  },
  balances_broken: {
    en: "Balances don't add up ({rows} wrong, first on {date}): this copy may have been changed",
    kn: '{rows} ಸಾಲುಗಳಲ್ಲಿ ಬ್ಯಾಲೆನ್ಸ್ ಸರಿಹೊಂದುವುದಿಲ್ಲ (ಮೊದಲು {date}): ಈ ಪ್ರತಿ ಬದಲಾಗಿರಬಹುದು',
    hi: '{rows} पंक्तियों में बैलेंस नहीं मिलता (पहली बार {date}): यह कॉपी बदली गई हो सकती है',
  },
  balances_ok: {
    en: 'Balances add up on all {rows} rows',
    kn: 'ಎಲ್ಲಾ {rows} ಸಾಲುಗಳಲ್ಲಿ ಬ್ಯಾಲೆನ್ಸ್ ಸರಿಹೊಂದುತ್ತದೆ',
    hi: 'सभी {rows} पंक्तियों में बैलेंस सही मिलता है',
  },
  name_ok: { en: 'Name on the account matches yours', kn: 'ಖಾತೆಯ ಹೆಸರು ನಿಮ್ಮ ಹೆಸರಿಗೆ ಹೊಂದುತ್ತದೆ', hi: 'खाते का नाम आपके नाम से मिलता है' },
  name_mismatch: {
    en: "Name on the account doesn't match yours",
    kn: 'ಖಾತೆಯ ಹೆಸರು ನಿಮ್ಮ ಹೆಸರಿಗೆ ಹೊಂದುವುದಿಲ್ಲ',
    hi: 'खाते का नाम आपके नाम से नहीं मिलता',
  },
  name_unknown: {
    en: 'Name not checked yet: add your name in Saathi',
    kn: 'ಹೆಸರು ಇನ್ನೂ ಪರಿಶೀಲಿಸಿಲ್ಲ: ಸಾಥಿಯಲ್ಲಿ ನಿಮ್ಮ ಹೆಸರು ಸೇರಿಸಿ',
    hi: 'नाम अभी जाँचा नहीं गया: साथी में अपना नाम जोड़ें',
  },
  account_ok: {
    en: 'Account number matches your passbook (ending {last4})',
    kn: 'ಖಾತೆ ಸಂಖ್ಯೆ ನಿಮ್ಮ ಪಾಸ್‌ಬುಕ್‌ಗೆ ಹೊಂದುತ್ತದೆ (ಕೊನೆಯ ಅಂಕಿಗಳು {last4})',
    hi: 'खाता नंबर आपकी पासबुक से मिलता है (आख़िरी अंक {last4})',
  },
  account_mismatch: {
    en: "Account number doesn't match the passbook",
    kn: 'ಖಾತೆ ಸಂಖ್ಯೆ ಪಾಸ್‌ಬುಕ್‌ಗೆ ಹೊಂದುವುದಿಲ್ಲ',
    hi: 'खाता नंबर पासबुक से नहीं मिलता',
  },
  account_unknown: {
    en: 'Account number not checked: add the last 4 digits from your passbook',
    kn: 'ಖಾತೆ ಸಂಖ್ಯೆ ಪರಿಶೀಲಿಸಿಲ್ಲ: ಪಾಸ್‌ಬುಕ್‌ನ ಕೊನೆಯ 4 ಅಂಕಿಗಳನ್ನು ಸೇರಿಸಿ',
    hi: 'खाता नंबर नहीं जाँचा गया: पासबुक के आख़िरी 4 अंक जोड़ें',
  },
  recent_ok: { en: 'Recent: runs up to {date}', kn: 'ಇತ್ತೀಚಿನದು: {date} ವರೆಗೆ ಇದೆ', hi: 'हाल का है: {date} तक' },
  recent_old: {
    en: 'Not recent: ends on {date}, {days} days ago. Download a new one.',
    kn: 'ಇತ್ತೀಚಿನದಲ್ಲ: {date} ರಂದು ಮುಗಿಯುತ್ತದೆ, {days} ದಿನಗಳ ಹಿಂದೆ. ಹೊಸದನ್ನು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.',
    hi: 'पुराना है: {date} को ख़त्म, {days} दिन पहले। नया डाउनलोड करें।',
  },
  months_ok: { en: '{months} full months of history', kn: '{months} ಪೂರ್ಣ ತಿಂಗಳ ದಾಖಲೆ', hi: '{months} पूरे महीनों का रिकॉर्ड' },
  months_short: {
    en: 'Only {months} full months: 6 or more are needed for a good picture',
    kn: 'ಕೇವಲ {months} ಪೂರ್ಣ ತಿಂಗಳು: ಸರಿಯಾದ ಚಿತ್ರಕ್ಕೆ 6 ಅಥವಾ ಹೆಚ್ಚು ಬೇಕು',
    hi: 'सिर्फ़ {months} पूरे महीने: सही तस्वीर के लिए 6 या ज़्यादा चाहिए',
  },
  payers_ok: {
    en: '{payers} different payers in {months} months',
    kn: '{months} ತಿಂಗಳಲ್ಲಿ {payers} ಬೇರೆ ಬೇರೆ ಜನರಿಂದ ಹಣ ಬಂದಿದೆ',
    hi: '{months} महीनों में {payers} अलग-अलग लोगों से पैसा आया',
  },
  payers_few: {
    en: 'Money comes from few people ({payers} payers; the top 3 give {share}%)',
    kn: 'ಕೆಲವೇ ಜನರಿಂದ ಹಣ ಬರುತ್ತದೆ ({payers} ಜನ; ಮೊದಲ 3 ಜನರಿಂದ {share}%)',
    hi: 'पैसा कुछ ही लोगों से आता है ({payers} लोग; सबसे बड़े 3 से {share}%)',
  },
  round_trip_none: { en: 'No money going round', kn: 'ಹಣ ಸುತ್ತಿ ಬರುತ್ತಿಲ್ಲ', hi: 'पैसा घुमाया नहीं गया' },
  round_trip: {
    en: 'Money going round: {amount} came in and went straight back to the same people ({count} times). Not counted.',
    kn: 'ಹಣ ಸುತ್ತುತ್ತಿದೆ: {amount} ಬಂದು ಅದೇ ಜನರಿಗೆ ತಕ್ಷಣ ಹಿಂದಿರುಗಿದೆ ({count} ಬಾರಿ). ಆದಾಯವೆಂದು ಎಣಿಸಿಲ್ಲ.',
    hi: 'पैसा घुमाया गया: {amount} आया और तुरंत उन्हीं लोगों को लौट गया ({count} बार)। आमदनी में नहीं गिना।',
  },
  jump: {
    en: 'Sudden jump in {months}: the steady months are used instead',
    kn: '{months} ರಲ್ಲಿ ದಿಢೀರ್ ಏರಿಕೆ: ಬದಲಿಗೆ ಸ್ಥಿರ ತಿಂಗಳುಗಳನ್ನು ಬಳಸಲಾಗಿದೆ',
    hi: '{months} में अचानक बढ़त: इसकी जगह सामान्य महीने लिए गए',
  },
  removed_own_transfer: {
    en: 'Not counted: {amount} moved from your own accounts',
    kn: 'ಎಣಿಸಿಲ್ಲ: ನಿಮ್ಮದೇ ಖಾತೆಗಳಿಂದ ಬಂದ {amount}',
    hi: 'नहीं गिना: आपके अपने खातों से आए {amount}',
  },
  removed_loan: { en: 'Not counted: {amount} of loans received', kn: 'ಎಣಿಸಿಲ್ಲ: ಸಾಲವಾಗಿ ಬಂದ {amount}', hi: 'नहीं गिना: कर्ज़ के रूप में मिले {amount}' },
  removed_refund: { en: 'Not counted: {amount} of refunds', kn: 'ಎಣಿಸಿಲ್ಲ: ಮರುಪಾವತಿ (ರೀಫಂಡ್) {amount}', hi: 'नहीं गिना: रिफ़ंड के {amount}' },
  removed_reversal: {
    en: 'Not counted: {amount} of failed or reversed payments',
    kn: 'ಎಣಿಸಿಲ್ಲ: ವಿಫಲ ಅಥವಾ ಹಿಂತಿರುಗಿದ ಪಾವತಿ {amount}',
    hi: 'नहीं गिना: फ़ेल या वापस हुए भुगतान {amount}',
  },
  removed_interest: { en: 'Not counted: {amount} of bank interest', kn: 'ಎಣಿಸಿಲ್ಲ: ಬ್ಯಾಂಕ್ ಬಡ್ಡಿ {amount}', hi: 'नहीं गिना: बैंक ब्याज {amount}' },
  removed_govt_benefit: {
    en: 'Not counted: {amount} of government benefits',
    kn: 'ಎಣಿಸಿಲ್ಲ: ಸರ್ಕಾರಿ ಸೌಲಭ್ಯದ {amount}',
    hi: 'नहीं गिना: सरकारी लाभ के {amount}',
  },
  upi_match_ok: {
    en: '{percent}% of {app} payments are in the bank statement',
    kn: '{app} ಪಾವತಿಗಳಲ್ಲಿ {percent}% ಬ್ಯಾಂಕ್ ಸ್ಟೇಟ್‌ಮೆಂಟ್‌ನಲ್ಲಿವೆ',
    hi: '{app} के {percent}% भुगतान बैंक स्टेटमेंट में हैं',
  },
  upi_match_low: {
    en: 'Only {percent}% of {app} payments are in the bank statement',
    kn: '{app} ಪಾವತಿಗಳಲ್ಲಿ ಕೇವಲ {percent}% ಬ್ಯಾಂಕ್ ಸ್ಟೇಟ್‌ಮೆಂಟ್‌ನಲ್ಲಿವೆ',
    hi: '{app} के सिर्फ़ {percent}% भुगतान बैंक स्टेटमेंट में हैं',
  },
  photos: {
    en: '{count} photos of records added as supporting proof (not counted as income)',
    kn: 'ಪೂರಕ ಸಾಕ್ಷಿಯಾಗಿ {count} ದಾಖಲೆಗಳ ಫೋಟೋ ಸೇರಿಸಲಾಗಿದೆ (ಆದಾಯವೆಂದು ಎಣಿಸಿಲ್ಲ)',
    hi: 'सहायक सबूत के तौर पर रिकॉर्ड की {count} फ़ोटो जोड़ी गईं (आमदनी में नहीं गिनी)',
  },
  existing_loans: {
    en: 'Your current loans cost about {amount} a month in interest, included in the estimate',
    kn: 'ನಿಮ್ಮ ಈಗಿನ ಸಾಲಗಳಿಗೆ ತಿಂಗಳಿಗೆ ಸುಮಾರು {amount} ಬಡ್ಡಿ, ಅಂದಾಜಿನಲ್ಲಿ ಸೇರಿಸಲಾಗಿದೆ',
    hi: 'आपके मौजूदा कर्ज़ों का ब्याज महीने में लगभग {amount}, अनुमान में शामिल है',
  },
  not_profit: {
    en: 'Only money received by UPI and bank. Cash sales are not included. This is not profit.',
    kn: 'UPI ಮತ್ತು ಬ್ಯಾಂಕ್ ಮೂಲಕ ಬಂದ ಹಣ ಮಾತ್ರ. ನಗದು ಮಾರಾಟ ಸೇರಿಲ್ಲ. ಇದು ಲಾಭವಲ್ಲ.',
    hi: 'सिर्फ़ UPI और बैंक से मिला पैसा। नकद बिक्री शामिल नहीं। यह मुनाफ़ा नहीं है।',
  },
};

const LOCALE = { en: 'en-IN', kn: 'kn-IN', hi: 'hi-IN' } as const;

function show(key: string, v: string | number, language: keyof Text): string {
  if (key === 'amount' && typeof v === 'number') return `₹${v.toLocaleString('en-IN')}`;
  if (key === 'date' && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
    return new Intl.DateTimeFormat(LOCALE[language], { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(v));
  }
  if (key === 'months' && typeof v === 'string') {
    return v
      .split(', ')
      .map((m) => new Intl.DateTimeFormat(LOCALE[language], { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-01`)))
      .join(', ');
  }
  return String(v);
}

export function reason(id: string, tone: Tone, values: ReasonValues = {}): Reason {
  const template = T[id];
  if (!template) throw new Error(`No text for reason ${id}`);
  const fill = (language: keyof Text) => template[language].replace(/\{(\w+)\}/g, (_, k: string) => (k in values ? show(k, values[k], language) : `{${k}}`));
  return { id, tone, values, text: { en: fill('en'), kn: fill('kn'), hi: fill('hi') } };
}

export const REASON_IDS = Object.keys(T);
