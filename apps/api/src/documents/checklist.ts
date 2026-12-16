import type { ApplicationChoice, DocumentKind } from '../db/schema.js';
import type { Facts, Text } from '../profile/facts.js';

const t = (en: string, kn: string, hi: string): Text => ({ en, kn, hi });

/** One line of the checklist. Any accepted document of one of `kinds` ticks it. */
export interface Requirement {
  id: string;
  label: Text;
  hint?: Text;
  kinds: DocumentKind[];
  required: boolean;
  /** Given in the income proof step (bank statement, passbook), not here. */
  step?: 'income';
}

const identity: Requirement = {
  id: 'identity',
  label: t('Identity proof', 'ಗುರುತಿನ ಪುರಾವೆ', 'पहचान का सबूत'),
  hint: t('Aadhaar, voter ID, PAN or driving licence', 'ಆಧಾರ್, ಮತದಾರರ ಚೀಟಿ, ಪ್ಯಾನ್ ಅಥವಾ ಚಾಲನಾ ಪರವಾನಗಿ', 'आधार, वोटर आईडी, पैन या ड्राइविंग लाइसेंस'),
  kinds: ['aadhaar', 'voter_id', 'pan', 'driving_licence'],
  required: true,
};
const address: Requirement = {
  id: 'address',
  label: t('Proof of where you live', 'ವಾಸಸ್ಥಳದ ಪುರಾವೆ', 'पते का सबूत'),
  hint: t(
    'Aadhaar, voter ID, driving licence, electricity bill or ration card. An Aadhaar card counts for both identity and address.',
    'ಆಧಾರ್, ಮತದಾರರ ಚೀಟಿ, ಚಾಲನಾ ಪರವಾನಗಿ, ವಿದ್ಯುತ್ ಬಿಲ್ ಅಥವಾ ಪಡಿತರ ಚೀಟಿ. ಆಧಾರ್ ಕಾರ್ಡ್ ಗುರುತು ಮತ್ತು ವಿಳಾಸ ಎರಡಕ್ಕೂ ಸಾಕು.',
    'आधार, वोटर आईडी, ड्राइविंग लाइसेंस, बिजली का बिल या राशन कार्ड। आधार कार्ड पहचान और पता दोनों के लिए चलता है।',
  ),
  kinds: ['aadhaar', 'voter_id', 'driving_licence', 'address_proof'],
  required: true,
};
const photo: Requirement = {
  id: 'photo',
  label: t('A photo of you', 'ನಿಮ್ಮ ಭಾವಚಿತ್ರ', 'आपकी फ़ोटो'),
  hint: t(
    'Passport size, or a clear photo of your face against a plain wall',
    'ಪಾಸ್‌ಪೋರ್ಟ್ ಅಳತೆ, ಅಥವಾ ಸಾದಾ ಗೋಡೆಯ ಮುಂದೆ ನಿಮ್ಮ ಮುಖದ ಸ್ಪಷ್ಟ ಫೋಟೋ',
    'पासपोर्ट साइज़, या सादी दीवार के सामने आपके चेहरे की साफ़ फ़ोटो',
  ),
  kinds: ['photo'],
  required: true,
};
const aadhaar: Requirement = {
  id: 'aadhaar',
  label: t('Aadhaar card', 'ಆಧಾರ್ ಕಾರ್ಡ್', 'आधार कार्ड'),
  hint: t(
    'A masked Aadhaar (only the last 4 digits shown) from the myAadhaar website is best.',
    'myAadhaar ವೆಬ್‌ಸೈಟ್‌ನ ಮಾಸ್ಕ್ ಮಾಡಿದ ಆಧಾರ್ (ಕೊನೆಯ 4 ಅಂಕಿ ಮಾತ್ರ) ಉತ್ತಮ.',
    'myAadhaar वेबसाइट से मास्क्ड आधार (सिर्फ़ आख़िरी 4 अंक) सबसे अच्छा है।',
  ),
  kinds: ['aadhaar'],
  required: true,
};
const quotation: Requirement = {
  id: 'quotation',
  label: t(
    'Price quotation for what you will buy',
    'ನೀವು ಖರೀದಿಸುವುದರ ದರಪಟ್ಟಿ',
    'जो ख़रीदेंगे उसका कोटेशन',
  ),
  hint: t(
    'Ask the seller for a written quotation with their name, the items and prices.',
    'ಮಾರಾಟಗಾರರಿಂದ ಅವರ ಹೆಸರು, ವಸ್ತುಗಳು ಮತ್ತು ಬೆಲೆಗಳಿರುವ ಲಿಖಿತ ದರಪಟ್ಟಿ ಕೇಳಿ.',
    'विक्रेता से उनके नाम, सामान और दाम वाला लिखित कोटेशन माँगें।',
  ),
  kinds: ['quotation'],
  required: true,
};
const projectReport: Requirement = {
  id: 'project_report',
  label: t('Project report', 'ಯೋಜನಾ ವರದಿ', 'परियोजना रिपोर्ट'),
  hint: t(
    'What the business does, what it costs, and what it will earn. The bank or office can help you write it.',
    'ವ್ಯಾಪಾರ ಏನು ಮಾಡುತ್ತದೆ, ಎಷ್ಟು ಖರ್ಚು, ಎಷ್ಟು ಗಳಿಸುತ್ತದೆ. ಬ್ಯಾಂಕ್ ಅಥವಾ ಕಚೇರಿ ಬರೆಯಲು ಸಹಾಯ ಮಾಡಬಹುದು.',
    'कारोबार क्या करता है, कितना ख़र्च, कितनी कमाई। बैंक या दफ़्तर लिखने में मदद कर सकता है।',
  ),
  kinds: ['project_report'],
  required: true,
};
const bankRecords = (required: boolean): Requirement => ({
  id: 'bank_records',
  label: t('Bank statement or passbook', 'ಬ್ಯಾಂಕ್ ಸ್ಟೇಟ್‌ಮೆಂಟ್ ಅಥವಾ ಪಾಸ್‌ಬುಕ್', 'बैंक स्टेटमेंट या पासबुक'),
  hint: t('Added in the income proof step.', 'ಆದಾಯ ಪುರಾವೆ ಹಂತದಲ್ಲಿ ಸೇರಿಸಲಾಗುತ್ತದೆ.', 'आमदनी के सबूत वाले चरण में जोड़ा जाता है।'),
  kinds: [],
  required,
  step: 'income',
});
const caste = (required: boolean): Requirement => ({
  id: 'caste',
  label: t('Caste certificate', 'ಜಾತಿ ಪ್ರಮಾಣಪತ್ರ', 'जाति प्रमाणपत्र'),
  hint: t('From the Tahsildar', 'ತಹಶೀಲ್ದಾರರಿಂದ', 'तहसीलदार से'),
  kinds: ['caste_certificate'],
  required,
});
const businessAddress: Requirement = {
  id: 'business_address',
  label: t('Proof of the business address', 'ವ್ಯಾಪಾರದ ವಿಳಾಸದ ಪುರಾವೆ', 'कारोबार के पते का सबूत'),
  hint: t('Shop licence, rent agreement or Udyam certificate', 'ಅಂಗಡಿ ಪರವಾನಗಿ, ಬಾಡಿಗೆ ಒಪ್ಪಂದ ಅಥವಾ ಉದ್ಯಮ್ ಪ್ರಮಾಣಪತ್ರ', 'दुकान लाइसेंस, किराया अनुबंध या उद्यम प्रमाणपत्र'),
  kinds: ['business_proof', 'address_proof', 'udyam_certificate'],
  required: true,
};

const projections: Requirement = {
  id: 'projections',
  label: t('Projected income and expenses', 'ಅಂದಾಜು ಆದಾಯ ಮತ್ತು ಖರ್ಚು', 'अनुमानित आमदनी और ख़र्च'),
  hint: t(
    'What the business will earn and spend while you repay the loan. Ask the bank for how many years: banks’ forms differ. The bank can help you write it.',
    'ಸಾಲ ತೀರಿಸುವ ಅವಧಿಯಲ್ಲಿ ವ್ಯಾಪಾರ ಎಷ್ಟು ಗಳಿಸುತ್ತದೆ, ಎಷ್ಟು ಖರ್ಚು ಮಾಡುತ್ತದೆ. ಎಷ್ಟು ವರ್ಷಗಳಿಗೆ ಬೇಕು ಎಂದು ಬ್ಯಾಂಕ್‌ನಲ್ಲಿ ಕೇಳಿ: ಬ್ಯಾಂಕ್‌ಗಳ ಫಾರ್ಮ್‌ಗಳು ಬೇರೆ ಬೇರೆ. ಬರೆಯಲು ಬ್ಯಾಂಕ್ ಸಹಾಯ ಮಾಡಬಹುದು.',
    'कर्ज़ चुकाने के दौरान कारोबार कितना कमाएगा और कितना ख़र्च करेगा। कितने साल का चाहिए, बैंक से पूछें: बैंकों के फ़ॉर्म अलग-अलग हैं। लिखने में बैंक मदद कर सकता है।',
  ),
  kinds: ['project_report'],
  required: true,
};
const accounts: Requirement = {
  id: 'accounts',
  label: t('Accounts and tax returns for the last 2 years', 'ಕಳೆದ 2 ವರ್ಷಗಳ ಲೆಕ್ಕಪತ್ರ ಮತ್ತು ತೆರಿಗೆ ರಿಟರ್ನ್', 'पिछले 2 साल का हिसाब-किताब और टैक्स रिटर्न'),
  hint: t(
    'Banks usually ask for these from ₹2 lakh. If you don’t have them, ask the bank what it will take instead before you go.',
    'ಬ್ಯಾಂಕ್‌ಗಳು ಸಾಮಾನ್ಯವಾಗಿ ₹2 ಲಕ್ಷದಿಂದ ಇವನ್ನು ಕೇಳುತ್ತವೆ. ನಿಮ್ಮ ಬಳಿ ಇಲ್ಲದಿದ್ದರೆ, ಹೋಗುವ ಮೊದಲು ಬದಲಿಗೆ ಏನು ಒಪ್ಪುತ್ತಾರೆ ಎಂದು ಬ್ಯಾಂಕ್‌ನಲ್ಲಿ ಕೇಳಿ.',
    'बैंक आमतौर पर ₹2 लाख से ये माँगते हैं। आपके पास न हों, तो जाने से पहले बैंक से पूछें कि इनकी जगह क्या चलेगा।',
  ),
  kinds: ['business_accounts'],
  required: false,
};

const buysSomething = (f: Facts) => ['machines', 'vehicle', 'stock', 'start'].includes(String(f.loan_purpose));
const reservedCategory = (f: Facts) => ['sc', 'st', 'obc'].includes(String(f.social_category));
const amount = (f: Facts) => (typeof f.loan_amount === 'number' ? f.loan_amount : 0);
const optional = (r: Requirement): Requirement => ({ ...r, required: false });

/**
 * From ₹2 lakh, banks' MUDRA and business loan forms (e.g. Canara NF 1010's checklist) also ask for projections and, for a running
 * business, 2 years of accounts with tax returns. The projections are required. The accounts are shown but don't block: many owners
 * Saathi serves have no returns, and what a bank takes instead is the bank's call, so the hint says to ask.
 */
export const LARGER_LOAN = 200_000;
const largerLoan = (f: Facts): (Requirement | false)[] => (amount(f) >= LARGER_LOAN ? [projections, f.business_stage === 'running' && accounts] : []);

/** The documents each scheme asks for, from its official list (the catalog's `documents`), as checkable lines. */
const BY_SCHEME: Record<string, (f: Facts) => (Requirement | false)[]> = {
  // MUDRA FAQ / JanSamarth: identity, address, photos, quotation; above ₹50,000 also bank statements; from ₹2 lakh, see largerLoan.
  mudra: (f) => [identity, address, photo, buysSomething(f) && quotation, amount(f) > 50_000 && bankRecords(true), ...largerLoan(f)],
  pmegp: (f) => [
    aadhaar,
    photo,
    projectReport,
    reservedCategory(f) && optional(caste(false)),
    f.area === 'rural' && {
      id: 'rural',
      label: t('Rural area certificate', 'ಗ್ರಾಮೀಣ ಪ್ರದೇಶ ಪ್ರಮಾಣಪತ್ರ', 'ग्रामीण क्षेत्र प्रमाणपत्र'),
      hint: t('For the higher village subsidy', 'ಹೆಚ್ಚಿನ ಹಳ್ಳಿ ಸಬ್ಸಿಡಿಗಾಗಿ', 'गाँव की ज़्यादा सब्सिडी के लिए'),
      kinds: ['rural_certificate'],
      required: false,
    },
    {
      id: 'education',
      label: t('School or training certificate', 'ಶಾಲೆ ಅಥವಾ ತರಬೇತಿ ಪ್ರಮಾಣಪತ್ರ', 'स्कूल या प्रशिक्षण प्रमाणपत्र'),
      kinds: ['education_certificate'],
      required: false,
    },
  ],
  'stand-up-india': (f) => [identity, address, ['sc', 'st'].includes(String(f.social_category)) && caste(true), projectReport, businessAddress],
  'pm-svanidhi': () => [aadhaar, bankRecords(true)],
  'pm-vishwakarma': () => [
    aadhaar,
    { ...address, id: 'ration_card', label: t('Ration card', 'ಪಡಿತರ ಚೀಟಿ', 'राशन कार्ड'), kinds: ['address_proof'], required: false },
    bankRecords(true),
  ],
  udyogini: () => [
    { ...address, kinds: ['voter_id', 'address_proof', 'aadhaar'] },
    caste(true),
    {
      id: 'age',
      label: t('Age proof', 'ವಯಸ್ಸಿನ ಪುರಾವೆ', 'उम्र का सबूत'),
      hint: t('Birth or school certificate', 'ಜನನ ಅಥವಾ ಶಾಲಾ ಪ್ರಮಾಣಪತ್ರ', 'जन्म या स्कूल प्रमाणपत्र'),
      kinds: ['education_certificate', 'other'],
      required: true,
    },
    projectReport,
    bankRecords(true),
  ],
};

/** A plain bank loan: what most banks ask for a small business loan. */
const BANK_LOAN = (f: Facts): (Requirement | false)[] => [
  identity,
  address,
  photo,
  {
    id: 'pan',
    label: t('PAN card', 'ಪ್ಯಾನ್ ಕಾರ್ಡ್', 'पैन कार्ड'),
    hint: t('Most banks ask for it. If you have none, the bank gives you Form 60 to fill.', 'ಹೆಚ್ಚಿನ ಬ್ಯಾಂಕ್‌ಗಳು ಕೇಳುತ್ತವೆ. ಇಲ್ಲದಿದ್ದರೆ ಬ್ಯಾಂಕ್ ಫಾರ್ಮ್ 60 ಕೊಡುತ್ತದೆ.', 'ज़्यादातर बैंक माँगते हैं। न हो तो बैंक फ़ॉर्म 60 भरवाता है।'),
    kinds: ['pan'],
    required: false,
  },
  optional(businessAddress),
  buysSomething(f) && quotation,
  bankRecords(true),
  ...largerLoan(f),
];

/** The checklist for the applicant's chosen path. A scheme added later without its own list gets the common documents and its official list as a note. */
export function requirementsFor(choice: ApplicationChoice, facts: Facts, schemeDocuments: Text[] = []): Requirement[] {
  if (facts.applicant_type === 'group') return groupRequirements(schemeDocuments);
  const build = choice.path === 'bank_loan' ? BANK_LOAN : (BY_SCHEME[choice.schemeId ?? ''] ?? null);
  if (build) return build(facts).filter((r): r is Requirement => !!r);
  return [
    identity,
    address,
    photo,
    {
      id: 'other',
      label: t('Other documents the scheme asks for', 'ಯೋಜನೆ ಕೇಳುವ ಇತರ ದಾಖಲೆಗಳು', 'योजना के माँगे अन्य दस्तावेज़'),
      hint: {
        en: schemeDocuments.map((d) => d.en).join(' · '),
        kn: schemeDocuments.map((d) => d.kn).join(' · '),
        hi: schemeDocuments.map((d) => d.hi).join(' · '),
      },
      kinds: ['other'],
      required: false,
    },
  ];
}

/**
 * Phase 6: a group (SHG or group enterprise) applies with the group's documents, not one person's. Members' ID cards carry
 * their own names, not the group's, so they go in as "other" (no name check); the group's passbook and books are the income step.
 */
function groupRequirements(schemeDocuments: Text[]): Requirement[] {
  return [
    {
      id: 'group_resolution',
      label: t("The group's resolution to borrow", 'ಸಾಲ ಪಡೆಯುವ ಸಂಘದ ನಿರ್ಣಯ', 'कर्ज़ लेने का समूह का प्रस्ताव'),
      hint: t(
        'A photo of the meeting resolution in the minutes book, signed by the members, naming who signs for the group.',
        'ಸದಸ್ಯರು ಸಹಿ ಮಾಡಿದ, ಸಂಘದ ಪರವಾಗಿ ಯಾರು ಸಹಿ ಮಾಡುತ್ತಾರೆ ಎಂದು ಹೇಳುವ ನಡವಳಿ ಪುಸ್ತಕದ ನಿರ್ಣಯದ ಫೋಟೋ.',
        'बैठक की कार्यवाही पुस्तिका में सदस्यों के हस्ताक्षर वाले प्रस्ताव की फ़ोटो, जिसमें लिखा हो कि समूह की ओर से कौन हस्ताक्षर करेगा।',
      ),
      kinds: ['group_resolution'],
      required: true,
    },
    {
      id: 'members_kyc',
      label: t("Members' ID cards", 'ಸದಸ್ಯರ ಗುರುತಿನ ಚೀಟಿಗಳು', 'सदस्यों के पहचान पत्र'),
      hint: t(
        'Aadhaar or voter ID of the members who sign, as photos. The bank checks them at the branch.',
        'ಸಹಿ ಮಾಡುವ ಸದಸ್ಯರ ಆಧಾರ್ ಅಥವಾ ಮತದಾರರ ಚೀಟಿಯ ಫೋಟೋಗಳು. ಬ್ಯಾಂಕ್ ಶಾಖೆಯಲ್ಲಿ ಪರಿಶೀಲಿಸುತ್ತದೆ.',
        'हस्ताक्षर करने वाली सदस्यों के आधार या वोटर आईडी की फ़ोटो। बैंक शाखा में जाँचता है।',
      ),
      kinds: ['other'],
      required: false,
    },
    {
      id: 'bank_records',
      label: t("The group's passbook and books", 'ಸಂಘದ ಪಾಸ್‌ಬುಕ್ ಮತ್ತು ಲೆಕ್ಕ ಪುಸ್ತಕಗಳು', 'समूह की पासबुक और किताबें'),
      hint: t('Added in the income proof step, as photos.', 'ಆದಾಯ ಪುರಾವೆ ಹಂತದಲ್ಲಿ ಫೋಟೋಗಳಾಗಿ ಸೇರಿಸಲಾಗುತ್ತದೆ.', 'आमदनी के सबूत वाले चरण में फ़ोटो के रूप में जोड़ा जाता है।'),
      kinds: [],
      required: true,
      step: 'income',
    },
    ...(schemeDocuments.length
      ? [
          {
            id: 'scheme_documents',
            label: t('What the scheme lists', 'ಯೋಜನೆ ಪಟ್ಟಿ ಮಾಡಿರುವುದು', 'योजना की सूची'),
            hint: {
              en: schemeDocuments.map((d) => d.en).join(' · '),
              kn: schemeDocuments.map((d) => d.kn).join(' · '),
              hi: schemeDocuments.map((d) => d.hi).join(' · '),
            },
            kinds: ['other'] as DocumentKind[],
            required: false,
          },
        ]
      : []),
  ];
}

export interface DocLike {
  id: string;
  kind: DocumentKind;
  status: 'accepted' | 'rejected';
  createdAt: Date;
}

export type ItemStatus = 'done' | 'missing' | 'rejected' | 'income_step';

/** Each requirement with its state: ticked by an accepted document, or the last try's rejection. */
export function checklistState<D extends DocLike>(requirements: Requirement[], docs: D[]) {
  return requirements.map((r) => {
    const mine = docs.filter((d) => r.kinds.includes(d.kind)).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const accepted = mine.filter((d) => d.status === 'accepted');
    const lastTry = mine[0];
    const status: ItemStatus = r.step === 'income' ? 'income_step' : accepted.length ? 'done' : lastTry?.status === 'rejected' ? 'rejected' : 'missing';
    return { requirement: r, status, accepted, lastRejected: !accepted.length && lastTry?.status === 'rejected' ? lastTry : null };
  });
}

/** Required documents still missing (not counting the income step). */
export const missingRequired = (state: ReturnType<typeof checklistState>) =>
  state.filter((s) => s.requirement.required && s.status !== 'done' && s.status !== 'income_step').map((s) => s.requirement.id);
