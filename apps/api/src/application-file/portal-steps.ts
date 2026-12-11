import type { ApplicationChoice } from '../db/schema.js';
import type { Text } from '../profile/facts.js';

const t = (en: string, kn: string, hi: string): Text => ({ en, kn, hi });

export type Portal = 'jansamarth' | 'pmegp' | 'scheme_site' | 'bank';

const JANSAMARTH = 'https://www.jansamarth.in/';
/** The catalog's PMEGP entry carries the official address; this is used only if it has none. */
const PMEGP = 'https://pmegp.msme.gov.in/';

const COMMON_END = [
  t(
    'Use exactly the details on your Saathi file (below), so the bank sees the same thing everywhere.',
    'ನಿಮ್ಮ ಸಾಥಿ ಫೈಲ್‌ನಲ್ಲಿರುವ (ಕೆಳಗೆ) ವಿವರಗಳನ್ನೇ ಬಳಸಿ, ಆಗ ಬ್ಯಾಂಕ್ ಎಲ್ಲೆಡೆ ಒಂದೇ ಮಾಹಿತಿ ನೋಡುತ್ತದೆ.',
    'अपनी साथी फ़ाइल (नीचे) वाली जानकारी ही डालें, ताकि बैंक को हर जगह एक जैसी जानकारी दिखे।',
  ),
  t(
    'Applying is free. Never pay anyone, and never share an OTP or PIN with a caller.',
    'ಅರ್ಜಿ ಉಚಿತ. ಯಾರಿಗೂ ಹಣ ಕೊಡಬೇಡಿ, ಕರೆ ಮಾಡುವವರಿಗೆ OTP ಅಥವಾ PIN ಹೇಳಬೇಡಿ.',
    'आवेदन मुफ़्त है। किसी को पैसे न दें, और फ़ोन करने वाले को OTP या PIN न बताएँ।',
  ),
];

const STEPS: Record<Portal, Text[]> = {
  jansamarth: [
    t('Open jansamarth.in and choose “Business Activity Loans”.', 'jansamarth.in ತೆರೆದು “Business Activity Loans” ಆಯ್ಕೆಮಾಡಿ.', 'jansamarth.in खोलें और “Business Activity Loans” चुनें।'),
    t('Tap “Check eligibility” and choose the MUDRA scheme (PMMY).', '“Check eligibility” ಒತ್ತಿ, ಮುದ್ರಾ ಯೋಜನೆ (PMMY) ಆಯ್ಕೆಮಾಡಿ.', '“Check eligibility” दबाएँ और मुद्रा योजना (PMMY) चुनें।'),
    t('Sign in with your mobile number and the OTP.', 'ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಮತ್ತು OTP ಯಿಂದ ಲಾಗಿನ್ ಆಗಿ.', 'अपने मोबाइल नंबर और OTP से लॉगिन करें।'),
    t('Fill in the loan amount, what it is for and your business details. Add your Udyam number if you have one.', 'ಸಾಲದ ಮೊತ್ತ, ಯಾವುದಕ್ಕೆ ಮತ್ತು ವ್ಯಾಪಾರದ ವಿವರ ಹಾಕಿ. ಉದ್ಯಮ್ ಸಂಖ್ಯೆ ಇದ್ದರೆ ಸೇರಿಸಿ.', 'कर्ज़ की रक़म, किसलिए, और कारोबार की जानकारी भरें। उद्यम नंबर हो तो डालें।'),
    t('If you are eligible, choose the bank branch near you and send the application. The bank will call you.', 'ಅರ್ಹರಾದರೆ, ಹತ್ತಿರದ ಬ್ಯಾಂಕ್ ಶಾಖೆ ಆಯ್ಕೆಮಾಡಿ ಅರ್ಜಿ ಕಳುಹಿಸಿ. ಬ್ಯಾಂಕ್ ನಿಮಗೆ ಕರೆ ಮಾಡುತ್ತದೆ.', 'पात्र हों तो पास की बैंक शाखा चुनकर आवेदन भेजें। बैंक आपको फ़ोन करेगा।'),
    ...COMMON_END,
  ],
  pmegp: [
    t('Open the PMEGP portal (link below) and start an application for a new unit.', 'PMEGP ಪೋರ್ಟಲ್ (ಕೆಳಗಿನ ಲಿಂಕ್) ತೆರೆದು ಹೊಸ ಘಟಕಕ್ಕೆ ಅರ್ಜಿ ಶುರು ಮಾಡಿ.', 'PMEGP पोर्टल (नीचे लिंक) खोलें और नई इकाई के लिए आवेदन शुरू करें।'),
    t('Fill in your Aadhaar, name, category and business details. Choose KVIC, KVIB or the District Industries Centre.', 'ಆಧಾರ್, ಹೆಸರು, ವರ್ಗ ಮತ್ತು ವ್ಯಾಪಾರದ ವಿವರ ಹಾಕಿ. KVIC, KVIB ಅಥವಾ ಜಿಲ್ಲಾ ಕೈಗಾರಿಕಾ ಕೇಂದ್ರ ಆಯ್ಕೆಮಾಡಿ.', 'आधार, नाम, वर्ग और कारोबार की जानकारी भरें। KVIC, KVIB या ज़िला उद्योग केंद्र चुनें।'),
    t('Upload the project report, photo and certificates from your Saathi documents.', 'ಸಾಥಿ ದಾಖಲೆಗಳಿಂದ ಯೋಜನಾ ವರದಿ, ಫೋಟೋ ಮತ್ತು ಪ್ರಮಾಣಪತ್ರಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.', 'साथी दस्तावेज़ों से परियोजना रिपोर्ट, फ़ोटो और प्रमाणपत्र अपलोड करें।'),
    t('Choose the bank branch you want, then submit. Write down your application number.', 'ನಿಮಗೆ ಬೇಕಾದ ಬ್ಯಾಂಕ್ ಶಾಖೆ ಆಯ್ಕೆಮಾಡಿ, ನಂತರ ಸಲ್ಲಿಸಿ. ಅರ್ಜಿ ಸಂಖ್ಯೆ ಬರೆದಿಟ್ಟುಕೊಳ್ಳಿ.', 'अपनी पसंद की बैंक शाखा चुनें, फिर जमा करें। आवेदन नंबर लिख लें।'),
    ...COMMON_END,
  ],
  scheme_site: [
    t('Open the scheme’s official website (link below).', 'ಯೋಜನೆಯ ಅಧಿಕೃತ ವೆಬ್‌ಸೈಟ್ ತೆರೆಯಿರಿ (ಕೆಳಗಿನ ಲಿಂಕ್).', 'योजना की सरकारी वेबसाइट खोलें (नीचे लिंक)।'),
    t('Follow its steps to apply, with the details and documents from your Saathi file.', 'ನಿಮ್ಮ ಸಾಥಿ ಫೈಲ್‌ನ ವಿವರ ಮತ್ತು ದಾಖಲೆಗಳೊಂದಿಗೆ ಅದರ ಹಂತಗಳನ್ನು ಅನುಸರಿಸಿ.', 'अपनी साथी फ़ाइल की जानकारी और दस्तावेज़ों के साथ उसके चरण पूरे करें।'),
    ...COMMON_END,
  ],
  bank: [
    t('Go to your bank branch, or apply on JanSamarth for a business loan.', 'ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ಶಾಖೆಗೆ ಹೋಗಿ, ಅಥವಾ ಜನಸಮರ್ಥ್‌ನಲ್ಲಿ ವ್ಯಾಪಾರ ಸಾಲಕ್ಕೆ ಅರ್ಜಿ ಹಾಕಿ.', 'अपनी बैंक शाखा जाएँ, या जनसमर्थ पर कारोबारी कर्ज़ के लिए आवेदन करें।'),
    t('Show your Saathi file and documents. Ask for the loan type written on the file.', 'ನಿಮ್ಮ ಸಾಥಿ ಫೈಲ್ ಮತ್ತು ದಾಖಲೆಗಳನ್ನು ತೋರಿಸಿ. ಫೈಲ್‌ನಲ್ಲಿ ಬರೆದ ಸಾಲದ ವಿಧ ಕೇಳಿ.', 'अपनी साथी फ़ाइल और दस्तावेज़ दिखाएँ। फ़ाइल में लिखा कर्ज़ का प्रकार माँगें।'),
    ...COMMON_END,
  ],
};

/** Where and how to apply for the chosen path, with the same details. */
export function portalFor(choice: ApplicationChoice, applyUrl?: string): { portal: Portal; url: string; steps: Text[] } {
  if (choice.path === 'bank_loan') return { portal: 'bank', url: JANSAMARTH, steps: STEPS.bank };
  if (choice.schemeId === 'mudra') return { portal: 'jansamarth', url: JANSAMARTH, steps: STEPS.jansamarth };
  if (choice.schemeId === 'pmegp') return { portal: 'pmegp', url: applyUrl ?? PMEGP, steps: STEPS.pmegp };
  return { portal: 'scheme_site', url: applyUrl ?? JANSAMARTH, steps: STEPS.scheme_site };
}
