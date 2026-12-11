import type { Text } from '../profile/facts.js';

/** Why a document was not accepted, in words the applicant can act on. `{found}`, `{expected}` and `{name}` are filled in. */
export const REJECTION_REASONS = {
  unsupported_type: {
    en: 'This kind of file can’t be used. Take a photo, or choose a JPG, PNG or PDF file.',
    kn: 'ಈ ರೀತಿಯ ಫೈಲ್ ಬಳಸಲಾಗುವುದಿಲ್ಲ. ಫೋಟೋ ತೆಗೆಯಿರಿ, ಅಥವಾ JPG, PNG ಅಥವಾ PDF ಫೈಲ್ ಆಯ್ಕೆಮಾಡಿ.',
    hi: 'इस तरह की फ़ाइल इस्तेमाल नहीं हो सकती। फ़ोटो लें, या JPG, PNG या PDF फ़ाइल चुनें।',
  },
  too_large: {
    en: 'The file is too big (more than 8 MB). Take a photo instead.',
    kn: 'ಫೈಲ್ ತುಂಬಾ ದೊಡ್ಡದಾಗಿದೆ (8 MB ಗಿಂತ ಹೆಚ್ಚು). ಬದಲಿಗೆ ಫೋಟೋ ತೆಗೆಯಿರಿ.',
    hi: 'फ़ाइल बहुत बड़ी है (8 MB से ज़्यादा)। इसके बजाय फ़ोटो लें।',
  },
  too_small: {
    en: 'The photo is too small to read. Hold the phone closer so the document fills the screen.',
    kn: 'ಫೋಟೋ ಓದಲು ತುಂಬಾ ಚಿಕ್ಕದಾಗಿದೆ. ದಾಖಲೆ ಪರದೆ ತುಂಬುವಂತೆ ಫೋನ್ ಹತ್ತಿರ ಹಿಡಿಯಿರಿ.',
    hi: 'फ़ोटो पढ़ने के लिए बहुत छोटी है। फ़ोन पास रखें ताकि दस्तावेज़ पूरी स्क्रीन में आए।',
  },
  blank_or_blurry: {
    en: 'The photo looks blank or blurred. Hold the phone still, in good light, and take it again.',
    kn: 'ಫೋಟೋ ಖಾಲಿ ಅಥವಾ ಮಸುಕಾಗಿ ಕಾಣುತ್ತಿದೆ. ಒಳ್ಳೆಯ ಬೆಳಕಿನಲ್ಲಿ ಫೋನ್ ಅಲುಗಾಡದಂತೆ ಹಿಡಿದು ಮತ್ತೆ ತೆಗೆಯಿರಿ.',
    hi: 'फ़ोटो खाली या धुँधली लग रही है। अच्छी रोशनी में फ़ोन स्थिर रखकर फिर से लें।',
  },
  unreadable: {
    en: 'We could not read the words on it. Take the photo again in good light, without shadow or shine on it.',
    kn: 'ಅದರಲ್ಲಿರುವ ಅಕ್ಷರಗಳನ್ನು ಓದಲಾಗಲಿಲ್ಲ. ನೆರಳು ಅಥವಾ ಹೊಳಪು ಇಲ್ಲದೆ, ಒಳ್ಳೆಯ ಬೆಳಕಿನಲ್ಲಿ ಮತ್ತೆ ಫೋಟೋ ತೆಗೆಯಿರಿ.',
    hi: 'इस पर लिखा हुआ पढ़ा नहीं जा सका। बिना छाया या चमक के, अच्छी रोशनी में फिर से फ़ोटो लें।',
  },
  wrong_type: {
    en: 'This is not your {expected}. It looks like: {found}. Please upload your {expected}.',
    kn: 'ಇದು ನಿಮ್ಮ {expected} ಅಲ್ಲ. ಇದು ಹೀಗೆ ಕಾಣುತ್ತಿದೆ: {found}. ದಯವಿಟ್ಟು ನಿಮ್ಮ {expected} ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.',
    hi: 'यह आपका {expected} नहीं है। यह ऐसा लग रहा है: {found}। कृपया अपना {expected} अपलोड करें।',
  },
  name_mismatch: {
    en: 'The name on this document ({found}) does not match your name ({name}). Use your own document, or correct your name above if it is written differently.',
    kn: 'ಈ ದಾಖಲೆಯಲ್ಲಿರುವ ಹೆಸರು ({found}) ನಿಮ್ಮ ಹೆಸರಿಗೆ ({name}) ಹೊಂದುತ್ತಿಲ್ಲ. ನಿಮ್ಮದೇ ದಾಖಲೆ ಬಳಸಿ, ಅಥವಾ ಹೆಸರು ಬೇರೆ ರೀತಿ ಬರೆದಿದ್ದರೆ ಮೇಲೆ ಸರಿಪಡಿಸಿ.',
    hi: 'इस दस्तावेज़ पर नाम ({found}) आपके नाम ({name}) से नहीं मिलता। अपना ही दस्तावेज़ लगाएँ, या अगर नाम अलग तरह से लिखा है तो ऊपर ठीक करें।',
  },
  aadhaar_unclear: {
    en: 'We could not read the last 4 digits of the Aadhaar number. Take the photo again so they are sharp, with only the first 8 digits covered.',
    kn: 'ಆಧಾರ್ ಸಂಖ್ಯೆಯ ಕೊನೆಯ 4 ಅಂಕಿಗಳನ್ನು ಓದಲಾಗಲಿಲ್ಲ. ಮೊದಲ 8 ಅಂಕಿಗಳನ್ನು ಮಾತ್ರ ಮುಚ್ಚಿ, ಅವು ಸ್ಪಷ್ಟವಾಗಿ ಕಾಣುವಂತೆ ಮತ್ತೆ ಫೋಟೋ ತೆಗೆಯಿರಿ.',
    hi: 'आधार नंबर के आख़िरी 4 अंक नहीं पढ़े जा सके। सिर्फ़ पहले 8 अंक ढककर, ऐसी फ़ोटो फिर से लें कि वे साफ़ दिखें।',
  },
  aadhaar_not_masked: {
    en: 'The whole Aadhaar number can be seen. Cover the first 8 digits (on the front and the back) and upload it again. Only the last 4 digits should show.',
    kn: 'ಆಧಾರ್ ಸಂಖ್ಯೆ ಪೂರ್ತಿ ಕಾಣುತ್ತಿದೆ. ಮೊದಲ 8 ಅಂಕಿಗಳನ್ನು (ಮುಂದೆ ಮತ್ತು ಹಿಂದೆ) ಮುಚ್ಚಿ ಮತ್ತೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ. ಕೊನೆಯ 4 ಅಂಕಿಗಳು ಮಾತ್ರ ಕಾಣಬೇಕು.',
    hi: 'पूरा आधार नंबर दिख रहा है। पहले 8 अंक (आगे और पीछे) ढककर फिर से अपलोड करें। सिर्फ़ आख़िरी 4 अंक दिखने चाहिए।',
  },
  aadhaar_photo_only: {
    en: 'For Aadhaar, take a photo of the card (or a screenshot) so you can cover the first 8 digits before it is sent. A PDF can’t be covered.',
    kn: 'ಆಧಾರ್‌ಗೆ, ಕಾರ್ಡ್‌ನ ಫೋಟೋ (ಅಥವಾ ಸ್ಕ್ರೀನ್‌ಶಾಟ್) ತೆಗೆಯಿರಿ, ಕಳುಹಿಸುವ ಮೊದಲು ಮೊದಲ 8 ಅಂಕಿಗಳನ್ನು ಮುಚ್ಚಲು. PDF ಅನ್ನು ಮುಚ್ಚಲಾಗುವುದಿಲ್ಲ.',
    hi: 'आधार के लिए कार्ड की फ़ोटो (या स्क्रीनशॉट) लें, ताकि भेजने से पहले पहले 8 अंक ढक सकें। PDF को ढका नहीं जा सकता।',
  },
  check_failed: {
    en: 'We could not check this document just now. Please try again in a few minutes.',
    kn: 'ಈ ದಾಖಲೆಯನ್ನು ಈಗ ಪರಿಶೀಲಿಸಲಾಗಲಿಲ್ಲ. ಕೆಲವು ನಿಮಿಷಗಳ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    hi: 'यह दस्तावेज़ अभी जाँचा नहीं जा सका। कुछ मिनट बाद फिर से कोशिश करें।',
  },
  duplicate: {
    en: 'You already uploaded this same file.',
    kn: 'ಇದೇ ಫೈಲ್ ಅನ್ನು ನೀವು ಈಗಾಗಲೇ ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ್ದೀರಿ.',
    hi: 'आप यही फ़ाइल पहले ही अपलोड कर चुके हैं।',
  },
} satisfies Record<string, Text>;

export type RejectionReason = keyof typeof REJECTION_REASONS;

/** The reason in all three languages, with its blanks filled (kind names in the same language). */
export function reasonText(reason: RejectionReason, values: Record<string, Text | string> = {}): Text {
  const fill = (lang: keyof Text) =>
    REJECTION_REASONS[reason][lang].replace(/\{(\w+)\}/g, (_, key: string) => {
      const v = values[key];
      return v === undefined ? '' : typeof v === 'string' ? v : v[lang];
    });
  return { en: fill('en'), kn: fill('kn'), hi: fill('hi') };
}
