import type { DocumentKind } from '../db/schema.js';
import type { Text } from '../profile/facts.js';

const t = (en: string, kn: string, hi: string): Text => ({ en, kn, hi });

/**
 * Every kind of document Saathi takes, as the applicant would call it.
 * The Kannada and Hindi texts need checking by a native speaker before launch.
 */
export const KIND_LABELS: Record<DocumentKind, Text> = {
  aadhaar: t('Aadhaar card', 'ಆಧಾರ್ ಕಾರ್ಡ್', 'आधार कार्ड'),
  pan: t('PAN card', 'ಪ್ಯಾನ್ ಕಾರ್ಡ್', 'पैन कार्ड'),
  voter_id: t('Voter ID card', 'ಮತದಾರರ ಗುರುತಿನ ಚೀಟಿ', 'वोटर आईडी कार्ड'),
  driving_licence: t('Driving licence', 'ಚಾಲನಾ ಪರವಾನಗಿ', 'ड्राइविंग लाइसेंस'),
  address_proof: t(
    'Electricity bill, ration card or rent agreement',
    'ವಿದ್ಯುತ್ ಬಿಲ್, ಪಡಿತರ ಚೀಟಿ ಅಥವಾ ಬಾಡಿಗೆ ಒಪ್ಪಂದ',
    'बिजली का बिल, राशन कार्ड या किराया अनुबंध',
  ),
  photo: t('Passport-size photo of you', 'ನಿಮ್ಮ ಪಾಸ್‌ಪೋರ್ಟ್ ಅಳತೆಯ ಭಾವಚಿತ್ರ', 'आपकी पासपोर्ट साइज़ फ़ोटो'),
  quotation: t('Price quotation from the seller', 'ಮಾರಾಟಗಾರರಿಂದ ದರಪಟ್ಟಿ', 'विक्रेता का कोटेशन'),
  project_report: t('Project report', 'ಯೋಜನಾ ವರದಿ', 'परियोजना रिपोर्ट'),
  caste_certificate: t('Caste certificate', 'ಜಾತಿ ಪ್ರಮಾಣಪತ್ರ', 'जाति प्रमाणपत्र'),
  rural_certificate: t('Rural area certificate', 'ಗ್ರಾಮೀಣ ಪ್ರದೇಶ ಪ್ರಮಾಣಪತ್ರ', 'ग्रामीण क्षेत्र प्रमाणपत्र'),
  education_certificate: t('School or training certificate', 'ಶಾಲೆ ಅಥವಾ ತರಬೇತಿ ಪ್ರಮಾಣಪತ್ರ', 'स्कूल या प्रशिक्षण प्रमाणपत्र'),
  business_proof: t(
    'Shop licence, vending certificate or trade licence',
    'ಅಂಗಡಿ ಪರವಾನಗಿ, ಮಾರಾಟ ಪ್ರಮಾಣಪತ್ರ ಅಥವಾ ವ್ಯಾಪಾರ ಪರವಾನಗಿ',
    'दुकान लाइसेंस, वेंडिंग प्रमाणपत्र या ट्रेड लाइसेंस',
  ),
  udyam_certificate: t('Udyam registration certificate', 'ಉದ್ಯಮ್ ನೋಂದಣಿ ಪ್ರಮಾಣಪತ್ರ', 'उद्यम पंजीकरण प्रमाणपत्र'),
  other: t('Other document', 'ಇತರ ದಾಖಲೆ', 'अन्य दस्तावेज़'),
  // Phase 6
  group_resolution: t("The group's resolution to borrow, signed by members", 'ಸದಸ್ಯರು ಸಹಿ ಮಾಡಿದ ಸಾಲ ಪಡೆಯುವ ಸಂಘದ ನಿರ್ಣಯ', 'सदस्यों के हस्ताक्षर वाला समूह का कर्ज़ लेने का प्रस्ताव'),
  business_accounts: t(
    'Balance sheet, profit and loss account or tax return',
    'ಆಸ್ತಿ-ಹೊಣೆ ಪಟ್ಟಿ, ಲಾಭ-ನಷ್ಟ ಲೆಕ್ಕ ಅಥವಾ ತೆರಿಗೆ ರಿಟರ್ನ್',
    'बैलेंस शीट, लाभ-हानि खाता या टैक्स रिटर्न',
  ),
};

/** Kinds that carry the holder's name, so the name on them must match the applicant's. */
export const NAMED_KINDS = new Set<DocumentKind>([
  'aadhaar',
  'pan',
  'voter_id',
  'driving_licence',
  'address_proof',
  'caste_certificate',
  'rural_certificate',
  'education_certificate',
  'business_proof',
  'udyam_certificate',
]);
