import type { Language } from '../db/schema.js';
import type { Text } from '../profile/facts.js';
import { smsTextProblem } from '../sms/sms-safety.js';

const t = (en: string, kn: string, hi: string): Text => ({ en, kn, hi });

const HELP = t(
  'If it is hard, we will ask a helper to contact you.',
  'ಕಷ್ಟವಾದರೆ, ಸಹಾಯಕರೊಬ್ಬರು ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುವಂತೆ ಕೇಳುತ್ತೇವೆ.',
  'मुश्किल हो तो हम किसी सहायक से आपसे संपर्क करने को कहेंगे।',
);
const withHelp = (text: Text): Text => ({ en: `${text.en} ${HELP.en}`, kn: `${text.kn} ${HELP.kn}`, hi: `${text.hi} ${HELP.hi}` });

/**
 * Every SMS the agent can send. Fixed texts, so nothing personal can slip in: no names, numbers, amounts, Aadhaar,
 * income or links, and never the word "rejected" (other people read phones). They only say something is waiting and
 * to open Saathi. The Kannada and Hindi need checking by a native speaker before launch.
 */
export const SMS_TEMPLATES = {
  'missing_documents.remind': t(
    'Saathi: a few documents are still missing from your loan application. Open Saathi and add them with your phone camera.',
    'ಸಾಥಿ: ನಿಮ್ಮ ಸಾಲದ ಅರ್ಜಿಗೆ ಇನ್ನೂ ಕೆಲವು ದಾಖಲೆಗಳು ಬೇಕು. ಸಾಥಿ ತೆರೆದು ನಿಮ್ಮ ಫೋನ್ ಕ್ಯಾಮೆರಾದಿಂದ ಅವುಗಳನ್ನು ಸೇರಿಸಿ.',
    'साथी: आपके लोन आवेदन में अभी कुछ दस्तावेज़ बाकी हैं। साथी खोलें और फ़ोन के कैमरे से उन्हें जोड़ें।',
  ),
  'missing_documents.follow_up': withHelp(
    t(
      'Saathi: your loan application is still waiting for your documents. Open Saathi when you can.',
      'ಸಾಥಿ: ನಿಮ್ಮ ಸಾಲದ ಅರ್ಜಿ ಇನ್ನೂ ನಿಮ್ಮ ದಾಖಲೆಗಳಿಗಾಗಿ ಕಾಯುತ್ತಿದೆ. ಸಮಯ ಸಿಕ್ಕಾಗ ಸಾಥಿ ತೆರೆಯಿರಿ.',
      'साथी: आपका लोन आवेदन अभी भी आपके दस्तावेज़ों का इंतज़ार कर रहा है। समय मिले तो साथी खोलें।',
    ),
  ),
  'income_proof.remind': t(
    'Saathi: add your bank statement or passbook in Saathi, so the bank can see your income.',
    'ಸಾಥಿ: ಬ್ಯಾಂಕ್ ನಿಮ್ಮ ಆದಾಯ ನೋಡಲು, ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ಸ್ಟೇಟ್‌ಮೆಂಟ್ ಅಥವಾ ಪಾಸ್‌ಬುಕ್ ಅನ್ನು ಸಾಥಿಯಲ್ಲಿ ಸೇರಿಸಿ.',
    'साथी: अपना बैंक स्टेटमेंट या पासबुक साथी में जोड़ें, ताकि बैंक आपकी आमदनी देख सके।',
  ),
  'income_proof.follow_up': withHelp(
    t(
      'Saathi: your application still needs proof of income. Open Saathi to add a bank statement or passbook.',
      'ಸಾಥಿ: ನಿಮ್ಮ ಅರ್ಜಿಗೆ ಇನ್ನೂ ಆದಾಯದ ಪುರಾವೆ ಬೇಕು. ಬ್ಯಾಂಕ್ ಸ್ಟೇಟ್‌ಮೆಂಟ್ ಅಥವಾ ಪಾಸ್‌ಬುಕ್ ಸೇರಿಸಲು ಸಾಥಿ ತೆರೆಯಿರಿ.',
      'साथी: आपके आवेदन में अभी आमदनी का सबूत बाकी है। बैंक स्टेटमेंट या पासबुक जोड़ने के लिए साथी खोलें।',
    ),
  ),
  'approval.remind': t(
    'Saathi: your application is ready. Open Saathi, check it, and say yes to send it.',
    'ಸಾಥಿ: ನಿಮ್ಮ ಅರ್ಜಿ ಸಿದ್ಧವಾಗಿದೆ. ಸಾಥಿ ತೆರೆದು, ಅದನ್ನು ಪರಿಶೀಲಿಸಿ, ಕಳುಹಿಸಲು ಹೌದು ಎನ್ನಿ.',
    'साथी: आपका आवेदन तैयार है। साथी खोलें, उसे जाँचें और भेजने के लिए हाँ कहें।',
  ),
  'approval.follow_up': withHelp(
    t(
      'Saathi: your application is ready and waiting for your yes. Nothing is sent without it. Open Saathi to check it.',
      'ಸಾಥಿ: ನಿಮ್ಮ ಅರ್ಜಿ ಸಿದ್ಧವಾಗಿದ್ದು ನಿಮ್ಮ ಒಪ್ಪಿಗೆಗಾಗಿ ಕಾಯುತ್ತಿದೆ. ನಿಮ್ಮ ಒಪ್ಪಿಗೆ ಇಲ್ಲದೆ ಏನನ್ನೂ ಕಳುಹಿಸುವುದಿಲ್ಲ. ಪರಿಶೀಲಿಸಲು ಸಾಥಿ ತೆರೆಯಿರಿ.',
      'साथी: आपका आवेदन तैयार है और आपकी हाँ का इंतज़ार कर रहा है। आपकी हाँ के बिना कुछ नहीं भेजा जाता। जाँचने के लिए साथी खोलें।',
    ),
  ),
  'lender_request.remind': t(
    'Saathi: the bank or office has asked for one more thing for your application. Open Saathi to answer.',
    'ಸಾಥಿ: ನಿಮ್ಮ ಅರ್ಜಿಗಾಗಿ ಬ್ಯಾಂಕ್ ಅಥವಾ ಕಚೇರಿ ಇನ್ನೊಂದು ವಿಷಯ ಕೇಳಿದೆ. ಉತ್ತರಿಸಲು ಸಾಥಿ ತೆರೆಯಿರಿ.',
    'साथी: बैंक या दफ़्तर ने आपके आवेदन के लिए एक और चीज़ माँगी है। जवाब देने के लिए साथी खोलें।',
  ),
  'lender_request.follow_up': withHelp(
    t(
      'Saathi: the bank or office is still waiting for your answer. Your application can’t move until you reply in Saathi.',
      'ಸಾಥಿ: ಬ್ಯಾಂಕ್ ಅಥವಾ ಕಚೇರಿ ಇನ್ನೂ ನಿಮ್ಮ ಉತ್ತರಕ್ಕಾಗಿ ಕಾಯುತ್ತಿದೆ. ನೀವು ಸಾಥಿಯಲ್ಲಿ ಉತ್ತರಿಸುವವರೆಗೆ ಅರ್ಜಿ ಮುಂದೆ ಹೋಗುವುದಿಲ್ಲ.',
      'साथी: बैंक या दफ़्तर अभी भी आपके जवाब का इंतज़ार कर रहा है। साथी में जवाब देने तक आवेदन आगे नहीं बढ़ेगा।',
    ),
  ),
  'scheme_window.notify': t(
    'Saathi: applications for {scheme} are open now. Open Saathi to continue your application.',
    'ಸಾಥಿ: {scheme} ಗೆ ಅರ್ಜಿಗಳು ಈಗ ತೆರೆದಿವೆ. ನಿಮ್ಮ ಅರ್ಜಿಯನ್ನು ಮುಂದುವರಿಸಲು ಸಾಥಿ ತೆರೆಯಿರಿ.',
    'साथी: {scheme} के लिए आवेदन अब खुले हैं। अपना आवेदन आगे बढ़ाने के लिए साथी खोलें।',
  ),
  'next_option.notify': t(
    'Saathi: there is news about your application. Open Saathi to see what it means and what you can try next.',
    'ಸಾಥಿ: ನಿಮ್ಮ ಅರ್ಜಿಯ ಬಗ್ಗೆ ಸುದ್ದಿ ಇದೆ. ಅದರ ಅರ್ಥ ಮತ್ತು ಮುಂದೆ ಏನು ಪ್ರಯತ್ನಿಸಬಹುದು ಎಂದು ನೋಡಲು ಸಾಥಿ ತೆರೆಯಿರಿ.',
    'साथी: आपके आवेदन के बारे में ख़बर है। इसका मतलब और आगे क्या आज़मा सकते हैं, यह देखने के लिए साथी खोलें।',
  ),
} as const satisfies Record<string, Text>;

export type SmsTemplateKey = keyof typeof SMS_TEMPLATES;

export const isTemplateKey = (key: unknown): key is SmsTemplateKey => typeof key === 'string' && Object.hasOwn(SMS_TEMPLATES, key);

const GENERIC_SCHEME = t('the scheme you chose', 'ನೀವು ಆರಿಸಿದ ಯೋಜನೆ', 'आपकी चुनी योजना');

/** The text in one language. A scheme name that would make the text unsafe is replaced by "the scheme you chose". */
export function renderSms(key: SmsTemplateKey, language: Language, params: { scheme?: Text } = {}): string {
  const template = SMS_TEMPLATES[key][language];
  if (!template.includes('{scheme}')) return template;
  const named = template.replace('{scheme}', params.scheme?.[language] ?? GENERIC_SCHEME[language]);
  return smsTextProblem(named) ? template.replace('{scheme}', GENERIC_SCHEME[language]) : named;
}
