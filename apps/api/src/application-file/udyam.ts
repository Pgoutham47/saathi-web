import type { Text } from '../profile/facts.js';

const t = (en: string, kn: string, hi: string): Text => ({ en, kn, hi });

export const UDYAM_PORTAL = 'https://udyamregistration.gov.in/';

/** A Udyam number: UDYAM-KR-03-0012345 (state, district, serial). Returns it tidied, or null. */
export function normaliseUdyam(raw: string): string | null {
  const value = raw.toUpperCase().replace(/\s+/g, '').replace(/_/g, '-');
  const withDashes = /^UDYAM[A-Z]{2}\d{9}$/.test(value) ? `UDYAM-${value.slice(5, 7)}-${value.slice(7, 9)}-${value.slice(9)}` : value;
  return /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/.test(withDashes) ? withDashes : null;
}

/**
 * Help with Udyam registration, in plain words. From the official portal (udyamregistration.gov.in):
 * registration is free, online, based on Aadhaar, and needs no documents uploaded.
 */
export const UDYAM_GUIDE = {
  portal: UDYAM_PORTAL,
  why: t(
    'Udyam registration is the government’s record that you run a small business (MSME). Banks and schemes ask for it, and it can help you get a loan without collateral.',
    'ಉದ್ಯಮ್ ನೋಂದಣಿ ನೀವು ಸಣ್ಣ ವ್ಯಾಪಾರ (MSME) ನಡೆಸುತ್ತಿದ್ದೀರಿ ಎಂಬ ಸರ್ಕಾರದ ದಾಖಲೆ. ಬ್ಯಾಂಕ್‌ಗಳು ಮತ್ತು ಯೋಜನೆಗಳು ಇದನ್ನು ಕೇಳುತ್ತವೆ, ಮತ್ತು ಜಾಮೀನು ಇಲ್ಲದೆ ಸಾಲ ಪಡೆಯಲು ಸಹಾಯ ಮಾಡಬಹುದು.',
    'उद्यम पंजीकरण सरकार का रिकॉर्ड है कि आप छोटा कारोबार (MSME) चलाते हैं। बैंक और योजनाएँ इसे माँगती हैं, और यह बिना गारंटी के कर्ज़ पाने में मदद कर सकता है।',
  ),
  free: t(
    'It is free. Use only the official website below. Other websites that ask for money are not the government.',
    'ಇದು ಉಚಿತ. ಕೆಳಗಿನ ಅಧಿಕೃತ ವೆಬ್‌ಸೈಟ್ ಮಾತ್ರ ಬಳಸಿ. ಹಣ ಕೇಳುವ ಬೇರೆ ವೆಬ್‌ಸೈಟ್‌ಗಳು ಸರ್ಕಾರದ್ದಲ್ಲ.',
    'यह मुफ़्त है। सिर्फ़ नीचे दी गई सरकारी वेबसाइट इस्तेमाल करें। पैसे माँगने वाली दूसरी वेबसाइटें सरकार की नहीं हैं।',
  ),
  needs: [
    t('Your Aadhaar number, and the mobile phone linked to it (for the OTP)', 'ನಿಮ್ಮ ಆಧಾರ್ ಸಂಖ್ಯೆ, ಮತ್ತು ಅದಕ್ಕೆ ಜೋಡಿಸಿದ ಮೊಬೈಲ್ (OTP ಗಾಗಿ)', 'आपका आधार नंबर, और उससे जुड़ा मोबाइल (OTP के लिए)'),
    t('Your PAN card number (and GST number, if you have one)', 'ನಿಮ್ಮ ಪ್ಯಾನ್ ಸಂಖ್ಯೆ (ಮತ್ತು GST ಸಂಖ್ಯೆ, ಇದ್ದರೆ)', 'आपका पैन नंबर (और GST नंबर, अगर हो)'),
    t('Your bank account number and IFSC code', 'ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ಖಾತೆ ಸಂಖ್ಯೆ ಮತ್ತು IFSC ಕೋಡ್', 'आपका बैंक खाता नंबर और IFSC कोड'),
    t('The business address, what it does, when it started, how many people work there', 'ವ್ಯಾಪಾರದ ವಿಳಾಸ, ಏನು ಮಾಡುತ್ತದೆ, ಯಾವಾಗ ಶುರುವಾಯಿತು, ಎಷ್ಟು ಜನ ಕೆಲಸ ಮಾಡುತ್ತಾರೆ', 'कारोबार का पता, क्या करता है, कब शुरू हुआ, कितने लोग काम करते हैं'),
  ],
  steps: [
    t('Open udyamregistration.gov.in and tap “For New Entrepreneurs who are not Registered yet as MSME”.', 'udyamregistration.gov.in ತೆರೆದು “For New Entrepreneurs who are not Registered yet as MSME” ಒತ್ತಿ.', 'udyamregistration.gov.in खोलें और “For New Entrepreneurs who are not Registered yet as MSME” दबाएँ।'),
    t('Type your Aadhaar number and name as on Aadhaar, then the OTP sent to your phone.', 'ಆಧಾರ್ ಸಂಖ್ಯೆ ಮತ್ತು ಆಧಾರ್‌ನಲ್ಲಿರುವಂತೆ ಹೆಸರು ಹಾಕಿ, ನಂತರ ಫೋನ್‌ಗೆ ಬಂದ OTP ಹಾಕಿ.', 'आधार नंबर और आधार जैसा नाम डालें, फिर फ़ोन पर आया OTP डालें।'),
    t('Type your PAN and the business details. No documents need to be uploaded.', 'ಪ್ಯಾನ್ ಮತ್ತು ವ್ಯಾಪಾರದ ವಿವರ ಹಾಕಿ. ಯಾವುದೇ ದಾಖಲೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಬೇಕಿಲ್ಲ.', 'पैन और कारोबार की जानकारी डालें। कोई दस्तावेज़ अपलोड नहीं करना है।'),
    t('Submit with the final OTP. Your Udyam number (UDYAM-KR-…) comes by SMS and email; write it below.', 'ಕೊನೆಯ OTP ಹಾಕಿ ಸಲ್ಲಿಸಿ. ನಿಮ್ಮ ಉದ್ಯಮ್ ಸಂಖ್ಯೆ (UDYAM-KR-…) SMS ಮತ್ತು ಇಮೇಲ್‌ನಲ್ಲಿ ಬರುತ್ತದೆ; ಕೆಳಗೆ ಬರೆಯಿರಿ.', 'आख़िरी OTP डालकर जमा करें। आपका उद्यम नंबर (UDYAM-KR-…) SMS और ईमेल पर आता है; नीचे लिखें।'),
  ],
  noPan: t(
    'No PAN or GST? Ask your bank, a microfinance office or SIDBI to register you on the Udyam Assist Platform. Take your Aadhaar and the phone linked to it.',
    'ಪ್ಯಾನ್ ಅಥವಾ GST ಇಲ್ಲವೇ? ನಿಮ್ಮ ಬ್ಯಾಂಕ್, ಮೈಕ್ರೋಫೈನಾನ್ಸ್ ಕಚೇರಿ ಅಥವಾ SIDBI ಗೆ ಉದ್ಯಮ್ ಅಸಿಸ್ಟ್ ಪ್ಲಾಟ್‌ಫಾರ್ಮ್‌ನಲ್ಲಿ ನೋಂದಣಿ ಮಾಡಲು ಕೇಳಿ. ಆಧಾರ್ ಮತ್ತು ಅದಕ್ಕೆ ಜೋಡಿಸಿದ ಫೋನ್ ತೆಗೆದುಕೊಂಡು ಹೋಗಿ.',
    'पैन या GST नहीं है? अपने बैंक, माइक्रोफ़ाइनेंस दफ़्तर या SIDBI से उद्यम असिस्ट प्लेटफ़ॉर्म पर पंजीकरण करवाएँ। आधार और उससे जुड़ा फ़ोन साथ ले जाएँ।',
  ),
  never: t(
    'Never share the OTP with anyone who calls you. Saathi never asks for it.',
    'ಕರೆ ಮಾಡುವ ಯಾರಿಗೂ OTP ಹೇಳಬೇಡಿ. ಸಾಥಿ ಅದನ್ನು ಎಂದಿಗೂ ಕೇಳುವುದಿಲ್ಲ.',
    'फ़ोन करने वाले किसी को OTP न बताएँ। साथी इसे कभी नहीं माँगता।',
  ),
};
