import type { Language } from '../db/schema.js';

/**
 * The privacy notice, versioned. Each version lists every piece of personal data Saathi collects at that stage,
 * why, who sees it and how long it is kept (DPDP Rules 2025, rule 3). When a later phase collects something new,
 * add a new version: everyone is asked to agree again before it is used.
 *
 * The Kannada and Hindi texts need checking by a native speaker before launch.
 */
export const CURRENT_NOTICE_VERSION = '2026-12-v9';
/* v2 (Phase 1): adds the business answers, age, gender, social category, family income, current loans and the chat. */
/* v3 (Phase 3): adds document photos, the Aadhaar number (last 4 digits only), the Udyam number and the application file. */
/* v3 also covers phase 2: bank and UPI app statements, and photos of business records. */
/* v4 (Phase 4): adds sending the file to the bank branch or scheme office, their questions and your replies, their decision, and (only with a separate yes) repayment at 3, 6 and 12 months. */
/* v4 also covers Phase 5: SMS reminders (own number only, capped, never at night, no Aadhaar/income/amounts/links), helper alerts for stuck files, and voice through the browser. */
/* v3 also covers phase 6: the follow-up answers some schemes need (backward-class group, religion, SHG, sanitation work, licence, food unit). */
/* v5 (Phase 6 groups): adds a helper acting for you (only with your yes, shown in your history, removable), and a group's members, roles and records (each member's own yes by a code to her phone, the phone not kept); federations see progress. */
/* v6 (Phase 8, pilot): only for people aged 18 or older; says plainly which data leaves India (Anthropic in the USA for the AI chat and
   document reading; the browser maker for voice on some phones); says what deleting removes, including the file at the bank or office. */
/* v9: AI becomes a separate yes, off by default; lists every kind of data that goes to Anthropic (USA) and the 24-hour deletion condition. */
/* v5 also covers Phase 7: the readiness score (business and money facts only) and the monthly fairness check (gender, category and district counted only in totals, small groups never shown). */

export interface NoticeItem {
  data: string;
  why: string;
}

export interface Notice {
  title: string;
  intro: string;
  items: NoticeItem[];
  whoSees: string;
  kept: string;
  rights: string[];
  complain: string;
  agree: string;
  /** The separate, optional yes to AI, shown unticked below the notice. */
  aiChoice: string;
  aiChoiceHint: string;
}

export const NOTICES: Record<Language, Notice> = {
  en: {
    title: 'Before we start: your data',
    intro: 'Saathi is free. We will never ask you for money, an OTP from your bank, or your UPI PIN. Here is exactly what we keep and why. Saathi is for people aged 18 or older.',
    items: [
      { data: 'The bank’s offer, your slow-month estimate and your decision', why: 'So you can check the payments before deciding. Your bank sees whether you accept or decline its offer.' },
      { data: 'Your funding deadline and monthly expenses', why: 'To compare application windows and estimate what you can repay. You can choose a document from an earlier rejected file to use again.' },
      { data: 'Your mobile number', why: 'To sign you in and send you updates about your application.' },
      { data: 'Your name and language', why: 'To speak to you in your language.' },
      { data: 'A history of what you do in Saathi', why: 'So you and we can see every step that was taken, and when.' },
      {
        data: 'Your business: what you do, where, for how long, how much you need and why',
        why: 'To find the schemes and loans that fit your business.',
      },
      {
        data: 'Your age, gender, social category (SC/ST/OBC), minority status and family income',
        why: 'Only because schemes have rules about these (for example, some are only for women or SC/ST). Never used for anything else.',
      },
      {
        data: 'Only if a scheme needs it: your backward-class group and community, your religion, whether you are in a self-help group, whether your family does sanitation work, whether you have a driving licence, how many people work for you and whether you make food',
        why: 'Some corporation and group schemes have rules about these. Asked only when a scheme you may get depends on the answer. Never used for anything else.',
      },
      { data: 'Loans you have now, and any past default', why: 'To show what your loans really cost, and because schemes check for defaults.' },
      {
        data: 'Your chat with Saathi',
        why: 'So the conversation can continue. Only if you say yes to AI: your messages and saved answers are sent to Anthropic, the company that makes the AI, to write the replies.',
      },
      {
        data: 'Photos of your documents (Aadhaar, PAN, voter ID, bills, certificates, your photo)',
        why: 'To check them and put them in your application. Kept locked (encrypted). A photo that fails the check is not kept. Only if you say yes to AI: the photo is sent to Anthropic, the company that makes the AI, to read it.',
      },
      {
        data: 'Your Aadhaar number: only its last 4 digits',
        why: 'To show the bank which Aadhaar you gave. The full number is never saved or shown anywhere in Saathi. A masked Aadhaar from the myAadhaar website is best.',
      },
      { data: 'Your Udyam registration number, if you have one', why: 'Banks and schemes ask for it.' },
      {
        data: 'Your application file, and your yes to it',
        why: 'Everything the bank or office needs, in one place. Nothing is sent without your yes to the file as it is.',
      },
      {
        data: 'Your bank and UPI app statements (money in and out, the account name and the last 4 digits of the account number)',
        why: 'To work out your income, check the statement is real and find a safe loan size. The file is kept so the bank can see it. A PDF password is used once to open the file and never kept.',
      },
      {
        data: 'Photos of your business records (SHG book, dairy slips, bills, passbook)',
        why: 'As supporting proof of your income, for the bank to see.',
      },
      {
        data: 'Your application file, once you send it: it goes to the bank branch or scheme office for your scheme and district, with your documents and income proof',
        why: 'So they can decide. Their questions, your replies, their decision and the loan or subsidy amount are kept, so you can follow each step.',
      },
      {
        data: 'Only if you say yes separately: whether you repay on time at 3, 6 and 12 months',
        why: 'The bank tells us, so Saathi can learn which files turn out well and make its guide fairer. You can say no, or stop it later.',
      },
      {
        data: 'Reminders by SMS to your own mobile number (at most 2 a day, never at night)',
        why: 'When something is missing, a scheme opens, or the bank or office is waiting for you. A text never carries your Aadhaar, income, amounts or links. If your application is stuck for many days, a Saathi helper is asked to contact you.',
      },
      {
        data: 'Voice, only when you tap the microphone or the speaker',
        why: 'Your phone’s browser turns your speech into text and reads answers aloud. On some phones (Chrome on Android) the browser’s maker does this on its own servers; Saathi only gets the text.',
      },
      {
        data: 'Only if you say yes: a helper (a cyber café, community resource person or bank mitra) applying for you',
        why: 'You say yes with a code sent to your phone, or on your own phone. The helper can then fill in and send your application for you; every step they take shows in your history with their name. Their SHG federation can see how your application is going. You can remove the helper at any time, and they stop seeing it at once.',
      },
      {
        data: 'If your self-help group or group enterprise applies: the group\'s name, the members\' names and roles, its savings, loans to members, meetings and books',
        why: 'Banks and group schemes ask for them. Each member can say yes to sharing with a code sent to her own phone; her phone number is not kept. The group\'s federation can see how the application is going.',
      },
      {
        data: 'A readiness score for your file, worked out only from your business and money facts (never your gender, caste, religion, region or name)',
        why: 'It shows you, and the bank or office you send your file to, how ready the file is and what would make it stronger. It is not a loan decision. To check every month that results are fair, your gender, category and district are counted with many other people\'s, without your name; small groups that could show who you are are never shown.',
      },
      {
        data: 'Where your data is kept',
        why: 'On Saathi\'s servers in India. AI is a separate choice: it is off unless you say yes, and you can turn it off at any time in Me. Only if you say yes, these go to Anthropic, the company that makes the AI, in the USA: your chat and saved answers, document photos, your bank and UPI transactions with the income summary, photos of your records, your current loans, your application file before you approve it (without your name or mobile), and the bank\'s questions and decision. Saathi turns AI on for real applications only after Anthropic agrees in writing to delete them within 24 hours. Turning AI off or deleting your data can\'t call back what was already sent. Your voice also leaves India on phones where the browser maker turns speech into text on its own servers.',
      },
    ],
    whoSees: 'Only you, and our team when you ask for help. Nobody else, unless you say yes first.',
    kept: 'Until you delete your data. Deleting removes at once your number, name, business answers, loans, chats, documents, statements and application file, including the file you sent to a bank or office, and ends any helper\'s access. A record that you agreed, and a history with no personal details, is kept as proof.',
    rights: ['See your data and its history', 'Change your name and language', 'Withdraw your agreement', 'Delete your data at any time'],
    complain: 'Questions or complaints: write to our grievance officer. If you are not satisfied, you can complain to the Data Protection Board of India.',
    agree: 'I agree',
    aiChoice: 'Yes, use AI to help me. My data goes to Anthropic in the USA, as above.',
    aiChoiceHint: 'Optional. Saathi works without it: the questions are fixed, and documents are checked by their file only. You can change this in Me at any time.',
  },
  kn: {
    title: 'ಶುರು ಮಾಡುವ ಮೊದಲು: ನಿಮ್ಮ ಮಾಹಿತಿ',
    intro: 'ಸಾಥಿ ಉಚಿತ. ನಾವು ಎಂದಿಗೂ ಹಣ, ಬ್ಯಾಂಕ್ OTP ಅಥವಾ ನಿಮ್ಮ UPI PIN ಕೇಳುವುದಿಲ್ಲ. ನಾವು ಏನು ಇಟ್ಟುಕೊಳ್ಳುತ್ತೇವೆ ಮತ್ತು ಏಕೆ ಎಂಬುದು ಇಲ್ಲಿದೆ. ಸಾಥಿ 18 ಅಥವಾ ಹೆಚ್ಚು ವಯಸ್ಸಿನವರಿಗೆ ಮಾತ್ರ.',
    items: [
      { data: 'ಬ್ಯಾಂಕಿನ ಕೊಡುಗೆ, ಕಡಿಮೆ ಆದಾಯದ ತಿಂಗಳ ಅಂದಾಜು ಮತ್ತು ನಿಮ್ಮ ನಿರ್ಧಾರ', why: 'ನಿರ್ಧರಿಸುವ ಮೊದಲು ಕಂತುಗಳನ್ನು ಪರಿಶೀಲಿಸಲು. ನೀವು ಕೊಡುಗೆಯನ್ನು ಒಪ್ಪಿದ್ದೀರಾ ಅಥವಾ ನಿರಾಕರಿಸಿದ್ದೀರಾ ಎಂಬುದು ಬ್ಯಾಂಕಿಗೆ ತಿಳಿಯುತ್ತದೆ.' },
      { data: 'ಹಣ ಬೇಕಾದ ದಿನಾಂಕ ಮತ್ತು ನಿಮ್ಮ ಮಾಸಿಕ ಖರ್ಚು', why: 'ಅರ್ಜಿ ಸಲ್ಲಿಸುವ ಅವಧಿಗಳನ್ನು ಹೋಲಿಸಲು ಮತ್ತು ಕಂತಿಗೆ ಉಳಿಯುವ ಹಣವನ್ನು ಅಂದಾಜಿಸಲು. ತಿರಸ್ಕೃತ ಅರ್ಜಿಯ ದಾಖಲೆಯನ್ನು ಮತ್ತೆ ಬಳಸಲು ನೀವು ಆಯ್ಕೆ ಮಾಡಬಹುದು.' },
      { data: 'ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ', why: 'ನಿಮ್ಮನ್ನು ಲಾಗಿನ್ ಮಾಡಲು ಮತ್ತು ನಿಮ್ಮ ಅರ್ಜಿಯ ಬಗ್ಗೆ ಮಾಹಿತಿ ಕಳಿಸಲು.' },
      { data: 'ನಿಮ್ಮ ಹೆಸರು ಮತ್ತು ಭಾಷೆ', why: 'ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಲು.' },
      { data: 'ಸಾಥಿಯಲ್ಲಿ ನೀವು ಮಾಡಿದ ಕೆಲಸಗಳ ದಾಖಲೆ', why: 'ಯಾವ ಹಂತ ಯಾವಾಗ ನಡೆಯಿತು ಎಂದು ನೀವು ಮತ್ತು ನಾವು ನೋಡಲು.' },
      {
        data: 'ನಿಮ್ಮ ವ್ಯಾಪಾರ: ಏನು ಮಾಡುತ್ತೀರಿ, ಎಲ್ಲಿ, ಎಷ್ಟು ಸಮಯದಿಂದ, ಎಷ್ಟು ಹಣ ಬೇಕು ಮತ್ತು ಏಕೆ',
        why: 'ನಿಮ್ಮ ವ್ಯಾಪಾರಕ್ಕೆ ಹೊಂದುವ ಯೋಜನೆಗಳು ಮತ್ತು ಸಾಲಗಳನ್ನು ಹುಡುಕಲು.',
      },
      {
        data: 'ನಿಮ್ಮ ವಯಸ್ಸು, ಲಿಂಗ, ಸಾಮಾಜಿಕ ವರ್ಗ (SC/ST/OBC), ಅಲ್ಪಸಂಖ್ಯಾತ ಸ್ಥಾನ ಮತ್ತು ಕುಟುಂಬದ ಆದಾಯ',
        why: 'ಯೋಜನೆಗಳಲ್ಲಿ ಇವುಗಳ ಬಗ್ಗೆ ನಿಯಮಗಳಿರುವುದರಿಂದ ಮಾತ್ರ (ಉದಾಹರಣೆಗೆ, ಕೆಲವು ಮಹಿಳೆಯರಿಗೆ ಅಥವಾ SC/STಗೆ ಮಾತ್ರ). ಬೇರೆ ಯಾವುದಕ್ಕೂ ಬಳಸುವುದಿಲ್ಲ.',
      },
      {
        data: 'ಯೋಜನೆಗೆ ಬೇಕಾದರೆ ಮಾತ್ರ: ನಿಮ್ಮ ಹಿಂದುಳಿದ ವರ್ಗದ ಪ್ರವರ್ಗ ಮತ್ತು ಸಮುದಾಯ, ನಿಮ್ಮ ಧರ್ಮ, ನೀವು ಸ್ವಸಹಾಯ ಸಂಘದಲ್ಲಿದ್ದೀರಾ, ನಿಮ್ಮ ಕುಟುಂಬ ನೈರ್ಮಲ್ಯ ಕೆಲಸ ಮಾಡುತ್ತದೆಯೇ, ನಿಮಗೆ ಚಾಲನಾ ಪರವಾನಗಿ ಇದೆಯೇ, ನಿಮ್ಮಲ್ಲಿ ಎಷ್ಟು ಜನ ಕೆಲಸ ಮಾಡುತ್ತಾರೆ ಮತ್ತು ನೀವು ಆಹಾರ ತಯಾರಿಸುತ್ತೀರಾ',
        why: 'ಕೆಲವು ನಿಗಮ ಮತ್ತು ಗುಂಪು ಯೋಜನೆಗಳಲ್ಲಿ ಇವುಗಳ ಬಗ್ಗೆ ನಿಯಮಗಳಿವೆ. ನಿಮಗೆ ಸಿಗಬಹುದಾದ ಯೋಜನೆ ಉತ್ತರವನ್ನು ಅವಲಂಬಿಸಿದಾಗ ಮಾತ್ರ ಕೇಳುತ್ತೇವೆ. ಬೇರೆ ಯಾವುದಕ್ಕೂ ಬಳಸುವುದಿಲ್ಲ.',
      },
      { data: 'ಈಗಿರುವ ಸಾಲಗಳು, ಮತ್ತು ಹಿಂದಿನ ಡೀಫಾಲ್ಟ್', why: 'ನಿಮ್ಮ ಸಾಲಗಳಿಗೆ ನಿಜವಾಗಿ ಎಷ್ಟು ಖರ್ಚು ಎಂದು ತೋರಿಸಲು, ಮತ್ತು ಯೋಜನೆಗಳು ಡೀಫಾಲ್ಟ್ ಪರಿಶೀಲಿಸುವುದರಿಂದ.' },
      {
        data: 'ಸಾಥಿಯೊಂದಿಗಿನ ನಿಮ್ಮ ಮಾತುಕತೆ',
        why: 'ಮಾತುಕತೆ ಮುಂದುವರಿಯಲು. ನೀವು AI ಗೆ ಹೌದು ಎಂದರೆ ಮಾತ್ರ: ಉತ್ತರ ಬರೆಯಲು ನಿಮ್ಮ ಸಂದೇಶಗಳು ಮತ್ತು ಉಳಿಸಿದ ಉತ್ತರಗಳನ್ನು AI ತಯಾರಿಸುವ ಆಂಥ್ರೋಪಿಕ್ ಕಂಪನಿಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ.',
      },
      {
        data: 'ನಿಮ್ಮ ದಾಖಲೆಗಳ ಫೋಟೋಗಳು (ಆಧಾರ್, ಪ್ಯಾನ್, ಮತದಾರರ ಚೀಟಿ, ಬಿಲ್‌ಗಳು, ಪ್ರಮಾಣಪತ್ರಗಳು, ನಿಮ್ಮ ಫೋಟೋ)',
        why: 'ಅವುಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ನಿಮ್ಮ ಅರ್ಜಿಗೆ ಸೇರಿಸಲು. ಬೀಗ ಹಾಕಿ (ಎನ್‌ಕ್ರಿಪ್ಟ್ ಮಾಡಿ) ಇಡಲಾಗುತ್ತದೆ. ಪರಿಶೀಲನೆಯಲ್ಲಿ ವಿಫಲವಾದ ಫೋಟೋ ಇಟ್ಟುಕೊಳ್ಳುವುದಿಲ್ಲ. ನೀವು AI ಗೆ ಹೌದು ಎಂದರೆ ಮಾತ್ರ: ಫೋಟೋ ಓದಲು ಅದನ್ನು AI ತಯಾರಿಸುವ ಆಂಥ್ರೋಪಿಕ್ ಕಂಪನಿಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ.',
      },
      {
        data: 'ನಿಮ್ಮ ಆಧಾರ್ ಸಂಖ್ಯೆ: ಕೊನೆಯ 4 ಅಂಕಿಗಳು ಮಾತ್ರ',
        why: 'ನೀವು ಯಾವ ಆಧಾರ್ ಕೊಟ್ಟಿದ್ದೀರಿ ಎಂದು ಬ್ಯಾಂಕ್‌ಗೆ ತೋರಿಸಲು. ಪೂರ್ತಿ ಸಂಖ್ಯೆಯನ್ನು ಸಾಥಿಯಲ್ಲಿ ಎಲ್ಲಿಯೂ ಉಳಿಸುವುದಿಲ್ಲ ಅಥವಾ ತೋರಿಸುವುದಿಲ್ಲ. myAadhaar ವೆಬ್‌ಸೈಟ್‌ನ ಮಾಸ್ಕ್ ಮಾಡಿದ ಆಧಾರ್ ಉತ್ತಮ.',
      },
      { data: 'ನಿಮ್ಮ ಉದ್ಯಮ್ ನೋಂದಣಿ ಸಂಖ್ಯೆ, ಇದ್ದರೆ', why: 'ಬ್ಯಾಂಕ್‌ಗಳು ಮತ್ತು ಯೋಜನೆಗಳು ಅದನ್ನು ಕೇಳುತ್ತವೆ.' },
      {
        data: 'ನಿಮ್ಮ ಅರ್ಜಿ ಫೈಲ್, ಮತ್ತು ಅದಕ್ಕೆ ನಿಮ್ಮ ಒಪ್ಪಿಗೆ',
        why: 'ಬ್ಯಾಂಕ್ ಅಥವಾ ಕಚೇರಿಗೆ ಬೇಕಾದ ಎಲ್ಲವೂ ಒಂದೇ ಕಡೆ. ಫೈಲ್ ಇರುವಂತೆಯೇ ನೀವು ಒಪ್ಪದೆ ಏನನ್ನೂ ಕಳುಹಿಸುವುದಿಲ್ಲ.',
      },
      {
        data: 'ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ಮತ್ತು UPI ಆ್ಯಪ್ ಸ್ಟೇಟ್‌ಮೆಂಟ್‌ಗಳು (ಬಂದ ಮತ್ತು ಹೋದ ಹಣ, ಖಾತೆಯ ಹೆಸರು, ಖಾತೆ ಸಂಖ್ಯೆಯ ಕೊನೆಯ 4 ಅಂಕಿಗಳು)',
        why: 'ನಿಮ್ಮ ಆದಾಯ ಲೆಕ್ಕ ಹಾಕಲು, ಸ್ಟೇಟ್‌ಮೆಂಟ್ ನಿಜವೇ ಎಂದು ಪರಿಶೀಲಿಸಲು ಮತ್ತು ಸುರಕ್ಷಿತ ಸಾಲದ ಮೊತ್ತ ಕಂಡುಹಿಡಿಯಲು. ಬ್ಯಾಂಕ್ ನೋಡಲು ಫೈಲ್ ಅನ್ನು ಇಡಲಾಗುತ್ತದೆ. PDF ಪಾಸ್‌ವರ್ಡ್ ಅನ್ನು ಫೈಲ್ ತೆರೆಯಲು ಒಮ್ಮೆ ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ, ಇಟ್ಟುಕೊಳ್ಳುವುದಿಲ್ಲ.',
      },
      {
        data: 'ನಿಮ್ಮ ವ್ಯಾಪಾರದ ದಾಖಲೆಗಳ ಫೋಟೋಗಳು (ಸ್ವಸಹಾಯ ಗುಂಪಿನ ಪುಸ್ತಕ, ಹಾಲಿನ ಚೀಟಿ, ಬಿಲ್‌ಗಳು, ಪಾಸ್‌ಬುಕ್)',
        why: 'ನಿಮ್ಮ ಆದಾಯಕ್ಕೆ ಪೂರಕ ಸಾಕ್ಷಿಯಾಗಿ, ಬ್ಯಾಂಕ್ ನೋಡಲು.',
      },
      {
        data: 'ನೀವು ಕಳುಹಿಸಿದ ನಂತರ ನಿಮ್ಮ ಅರ್ಜಿ ಫೈಲ್: ನಿಮ್ಮ ಯೋಜನೆ ಮತ್ತು ಜಿಲ್ಲೆಯ ಬ್ಯಾಂಕ್ ಶಾಖೆ ಅಥವಾ ಯೋಜನಾ ಕಚೇರಿಗೆ, ನಿಮ್ಮ ದಾಖಲೆಗಳು ಮತ್ತು ಆದಾಯ ಪುರಾವೆಯೊಂದಿಗೆ ಹೋಗುತ್ತದೆ',
        why: 'ಅವರು ತೀರ್ಮಾನಿಸಲು. ಅವರ ಪ್ರಶ್ನೆಗಳು, ನಿಮ್ಮ ಉತ್ತರಗಳು, ಅವರ ತೀರ್ಮಾನ ಮತ್ತು ಸಾಲ ಅಥವಾ ಸಬ್ಸಿಡಿ ಮೊತ್ತವನ್ನು ಇಡಲಾಗುತ್ತದೆ, ಆಗ ನೀವು ಪ್ರತಿ ಹಂತ ನೋಡಬಹುದು.',
      },
      {
        data: 'ನೀವು ಬೇರೆಯಾಗಿ ಒಪ್ಪಿದರೆ ಮಾತ್ರ: 3, 6 ಮತ್ತು 12 ತಿಂಗಳಲ್ಲಿ ನೀವು ಸಮಯಕ್ಕೆ ಸರಿಯಾಗಿ ಸಾಲ ಕಟ್ಟುತ್ತಿದ್ದೀರಾ',
        why: 'ಬ್ಯಾಂಕ್ ನಮಗೆ ತಿಳಿಸುತ್ತದೆ, ಆಗ ಯಾವ ಫೈಲ್‌ಗಳು ಚೆನ್ನಾಗಿ ನಡೆಯುತ್ತವೆ ಎಂದು ಸಾಥಿ ಕಲಿತು ತನ್ನ ಮಾರ್ಗದರ್ಶಿಯನ್ನು ಹೆಚ್ಚು ನ್ಯಾಯಯುತವಾಗಿಸುತ್ತದೆ. ನೀವು ಬೇಡ ಎನ್ನಬಹುದು, ಅಥವಾ ನಂತರ ನಿಲ್ಲಿಸಬಹುದು.',
      },
      {
        data: 'ನಿಮ್ಮ ಸ್ವಂತ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಗೆ SMS ಜ್ಞಾಪನೆಗಳು (ದಿನಕ್ಕೆ ಗರಿಷ್ಠ 2, ರಾತ್ರಿ ಎಂದಿಗೂ ಇಲ್ಲ)',
        why: 'ಏನಾದರೂ ಬಾಕಿ ಇದ್ದಾಗ, ಯೋಜನೆ ತೆರೆದಾಗ, ಅಥವಾ ಬ್ಯಾಂಕ್ ಅಥವಾ ಕಚೇರಿ ನಿಮಗಾಗಿ ಕಾಯುತ್ತಿರುವಾಗ. SMS ನಲ್ಲಿ ನಿಮ್ಮ ಆಧಾರ್, ಆದಾಯ, ಮೊತ್ತಗಳು ಅಥವಾ ಲಿಂಕ್‌ಗಳು ಎಂದಿಗೂ ಇರುವುದಿಲ್ಲ. ನಿಮ್ಮ ಅರ್ಜಿ ಹಲವು ದಿನ ನಿಂತರೆ, ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸಲು ಸಾಥಿ ಸಹಾಯಕರನ್ನು ಕೇಳಲಾಗುತ್ತದೆ.',
      },
      {
        data: 'ಧ್ವನಿ, ನೀವು ಮೈಕ್ ಅಥವಾ ಸ್ಪೀಕರ್ ಒತ್ತಿದಾಗ ಮಾತ್ರ',
        why: 'ನಿಮ್ಮ ಫೋನಿನ ಬ್ರೌಸರ್ ನಿಮ್ಮ ಮಾತನ್ನು ಅಕ್ಷರಕ್ಕೆ ಬದಲಿಸುತ್ತದೆ ಮತ್ತು ಉತ್ತರಗಳನ್ನು ಓದಿ ಹೇಳುತ್ತದೆ. ಕೆಲವು ಫೋನ್‌ಗಳಲ್ಲಿ (Android ನ Chrome) ಬ್ರೌಸರ್ ತಯಾರಕರು ಇದನ್ನು ತಮ್ಮ ಸರ್ವರ್‌ಗಳಲ್ಲಿ ಮಾಡುತ್ತಾರೆ; ಸಾಥಿಗೆ ಅಕ್ಷರ ಮಾತ್ರ ಸಿಗುತ್ತದೆ.',
      },
      {
        data: 'ನೀವು ಒಪ್ಪಿದರೆ ಮಾತ್ರ: ಸಹಾಯಕರು (ಸೈಬರ್ ಕೆಫೆ, ಸಮುದಾಯ ಸಂಪನ್ಮೂಲ ವ್ಯಕ್ತಿ ಅಥವಾ ಬ್ಯಾಂಕ್ ಮಿತ್ರ) ನಿಮ್ಮ ಪರವಾಗಿ ಅರ್ಜಿ ಹಾಕುವುದು',
        why: 'ನಿಮ್ಮ ಫೋನ್‌ಗೆ ಬರುವ ಕೋಡ್ ಮೂಲಕ ಅಥವಾ ನಿಮ್ಮ ಸ್ವಂತ ಫೋನ್‌ನಲ್ಲಿ ನೀವು ಒಪ್ಪುತ್ತೀರಿ. ನಂತರ ಸಹಾಯಕರು ನಿಮ್ಮ ಅರ್ಜಿ ತುಂಬಿ ಕಳುಹಿಸಬಹುದು; ಅವರು ಮಾಡುವ ಪ್ರತಿ ಹೆಜ್ಜೆ ಅವರ ಹೆಸರಿನೊಂದಿಗೆ ನಿಮ್ಮ ಇತಿಹಾಸದಲ್ಲಿ ಕಾಣುತ್ತದೆ. ಅವರ ಸ್ವಸಹಾಯ ಸಂಘಗಳ ಒಕ್ಕೂಟ ನಿಮ್ಮ ಅರ್ಜಿ ಹೇಗೆ ಸಾಗುತ್ತಿದೆ ಎಂದು ನೋಡಬಹುದು. ನೀವು ಯಾವಾಗ ಬೇಕಾದರೂ ಸಹಾಯಕರನ್ನು ತೆಗೆಯಬಹುದು; ಆಗಲೇ ಅವರಿಗೆ ಕಾಣುವುದು ನಿಲ್ಲುತ್ತದೆ.',
      },
      {
        data: 'ನಿಮ್ಮ ಸ್ವಸಹಾಯ ಸಂಘ ಅಥವಾ ಸಂಘದ ಉದ್ಯಮ ಅರ್ಜಿ ಹಾಕಿದರೆ: ಸಂಘದ ಹೆಸರು, ಸದಸ್ಯರ ಹೆಸರು ಮತ್ತು ಪಾತ್ರ, ಉಳಿತಾಯ, ಸದಸ್ಯರಿಗೆ ಸಾಲ, ಸಭೆಗಳು ಮತ್ತು ಲೆಕ್ಕ ಪುಸ್ತಕಗಳು',
        why: 'ಬ್ಯಾಂಕ್‌ಗಳು ಮತ್ತು ಸಂಘದ ಯೋಜನೆಗಳು ಇವನ್ನು ಕೇಳುತ್ತವೆ. ಪ್ರತಿ ಸದಸ್ಯೆ ತನ್ನ ಫೋನ್‌ಗೆ ಬರುವ ಕೋಡ್ ಮೂಲಕ ಹಂಚಿಕೊಳ್ಳಲು ಒಪ್ಪಬಹುದು; ಅವರ ಫೋನ್ ಸಂಖ್ಯೆ ಇಟ್ಟುಕೊಳ್ಳುವುದಿಲ್ಲ. ಸಂಘದ ಒಕ್ಕೂಟ ಅರ್ಜಿ ಹೇಗೆ ಸಾಗುತ್ತಿದೆ ಎಂದು ನೋಡಬಹುದು.',
      },
      {
        data: 'ನಿಮ್ಮ ಫೈಲ್‌ಗೆ ಸಿದ್ಧತೆಯ ಅಂಕ, ನಿಮ್ಮ ವ್ಯಾಪಾರ ಮತ್ತು ಹಣದ ವಿವರಗಳಿಂದ ಮಾತ್ರ (ನಿಮ್ಮ ಲಿಂಗ, ಜಾತಿ, ಧರ್ಮ, ಪ್ರದೇಶ ಅಥವಾ ಹೆಸರಿನಿಂದ ಎಂದಿಗೂ ಅಲ್ಲ)',
        why: 'ಫೈಲ್ ಎಷ್ಟು ಸಿದ್ಧವಾಗಿದೆ ಮತ್ತು ಅದನ್ನು ಏನು ಬಲಪಡಿಸುತ್ತದೆ ಎಂದು ನಿಮಗೆ ಮತ್ತು ನೀವು ಫೈಲ್ ಕಳುಹಿಸುವ ಬ್ಯಾಂಕ್ ಅಥವಾ ಕಚೇರಿಗೆ ತೋರಿಸುತ್ತದೆ. ಇದು ಸಾಲದ ನಿರ್ಧಾರವಲ್ಲ. ಫಲಿತಾಂಶಗಳು ನ್ಯಾಯವಾಗಿವೆಯೇ ಎಂದು ಪ್ರತಿ ತಿಂಗಳು ಪರಿಶೀಲಿಸಲು, ನಿಮ್ಮ ಲಿಂಗ, ವರ್ಗ ಮತ್ತು ಜಿಲ್ಲೆಯನ್ನು ಹೆಸರಿಲ್ಲದೆ ಇತರ ಅನೇಕರೊಂದಿಗೆ ಸೇರಿಸಿ ಎಣಿಸಲಾಗುತ್ತದೆ; ನೀವು ಯಾರೆಂದು ತೋರಿಸಬಹುದಾದ ಸಣ್ಣ ಗುಂಪುಗಳನ್ನು ಎಂದಿಗೂ ತೋರಿಸುವುದಿಲ್ಲ.',
      },
      {
        data: 'ನಿಮ್ಮ ಮಾಹಿತಿ ಎಲ್ಲಿ ಇರುತ್ತದೆ',
        why: 'ಭಾರತದಲ್ಲಿರುವ ಸಾಥಿಯ ಸರ್ವರ್‌ಗಳಲ್ಲಿ. AI ಒಂದು ಬೇರೆ ಆಯ್ಕೆ: ನೀವು ಹೌದು ಎನ್ನದಿದ್ದರೆ ಅದು ಆಫ್ ಇರುತ್ತದೆ, ಮತ್ತು \'ನಾನು\' ಪುಟದಲ್ಲಿ ಯಾವಾಗ ಬೇಕಾದರೂ ಆಫ್ ಮಾಡಬಹುದು. ನೀವು ಹೌದು ಎಂದರೆ ಮಾತ್ರ, ಇವು ಅಮೆರಿಕದ AI ಕಂಪನಿ ಆಂಥ್ರೋಪಿಕ್‌ಗೆ ಹೋಗುತ್ತವೆ: ನಿಮ್ಮ ಮಾತುಕತೆ ಮತ್ತು ಉಳಿಸಿದ ಉತ್ತರಗಳು, ದಾಖಲೆಗಳ ಫೋಟೋಗಳು, ಆದಾಯದ ಸಾರಾಂಶದೊಂದಿಗೆ ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ಮತ್ತು UPI ವಹಿವಾಟುಗಳು, ದಾಖಲೆ ಪುಸ್ತಕಗಳ ಫೋಟೋಗಳು, ಈಗಿರುವ ಸಾಲಗಳು, ನೀವು ಒಪ್ಪುವ ಮೊದಲು ನಿಮ್ಮ ಅರ್ಜಿ ಫೈಲ್ (ನಿಮ್ಮ ಹೆಸರು ಮತ್ತು ಮೊಬೈಲ್ ಇಲ್ಲದೆ), ಮತ್ತು ಬ್ಯಾಂಕಿನ ಪ್ರಶ್ನೆಗಳು ಮತ್ತು ನಿರ್ಧಾರ. 24 ಗಂಟೆಗಳಲ್ಲಿ ಅಳಿಸುವುದಾಗಿ ಆಂಥ್ರೋಪಿಕ್ ಬರವಣಿಗೆಯಲ್ಲಿ ಒಪ್ಪಿದ ನಂತರವೇ ಸಾಥಿ ನಿಜವಾದ ಅರ್ಜಿಗಳಿಗೆ AI ಆನ್ ಮಾಡುತ್ತದೆ. AI ಆಫ್ ಮಾಡಿದರೂ ಅಥವಾ ಮಾಹಿತಿ ಅಳಿಸಿದರೂ ಈಗಾಗಲೇ ಕಳುಹಿಸಿದ್ದನ್ನು ಹಿಂಪಡೆಯಲು ಆಗುವುದಿಲ್ಲ. ಕೆಲವು ಫೋನ್‌ಗಳಲ್ಲಿ ಬ್ರೌಸರ್ ತಯಾರಕರು ತಮ್ಮ ಸರ್ವರ್‌ಗಳಲ್ಲಿ ಮಾತನ್ನು ಅಕ್ಷರಗಳಾಗಿ ಮಾಡುವಾಗ ನಿಮ್ಮ ಧ್ವನಿಯೂ ಭಾರತದಿಂದ ಹೊರಗೆ ಹೋಗುತ್ತದೆ.',
      },
    ],
    whoSees: 'ನೀವು ಮಾತ್ರ, ಮತ್ತು ನೀವು ಸಹಾಯ ಕೇಳಿದಾಗ ನಮ್ಮ ತಂಡ. ನೀವು ಮೊದಲು ಒಪ್ಪದೆ ಬೇರೆ ಯಾರಿಗೂ ಇಲ್ಲ.',
    kept: 'ನೀವು ಅಳಿಸುವವರೆಗೆ. ಅಳಿಸಿದ ತಕ್ಷಣ ನಿಮ್ಮ ಸಂಖ್ಯೆ, ಹೆಸರು, ವ್ಯಾಪಾರದ ಉತ್ತರಗಳು, ಸಾಲಗಳು, ಮಾತುಕತೆ, ದಾಖಲೆಗಳು, ಸ್ಟೇಟ್‌ಮೆಂಟ್‌ಗಳು ಮತ್ತು ಅರ್ಜಿ ಫೈಲ್ ಹೋಗುತ್ತವೆ, ಬ್ಯಾಂಕ್ ಅಥವಾ ಕಚೇರಿಗೆ ಕಳಿಸಿದ ಫೈಲ್ ಕೂಡ; ಯಾವುದೇ ಸಹಾಯಕರ ಪ್ರವೇಶ ನಿಲ್ಲುತ್ತದೆ. ನೀವು ಒಪ್ಪಿದ್ದರ ದಾಖಲೆ ಮತ್ತು ವೈಯಕ್ತಿಕ ಮಾಹಿತಿ ಇಲ್ಲದ ಇತಿಹಾಸ ಸಾಕ್ಷಿಯಾಗಿ ಉಳಿಯುತ್ತದೆ.',
    rights: ['ನಿಮ್ಮ ಮಾಹಿತಿ ಮತ್ತು ಅದರ ದಾಖಲೆ ನೋಡಿ', 'ಹೆಸರು ಮತ್ತು ಭಾಷೆ ಬದಲಿಸಿ', 'ನಿಮ್ಮ ಒಪ್ಪಿಗೆ ಹಿಂಪಡೆಯಿರಿ', 'ಯಾವಾಗ ಬೇಕಾದರೂ ನಿಮ್ಮ ಮಾಹಿತಿ ಅಳಿಸಿ'],
    complain: 'ಪ್ರಶ್ನೆ ಅಥವಾ ದೂರು: ನಮ್ಮ ಕುಂದುಕೊರತೆ ಅಧಿಕಾರಿಗೆ ಬರೆಯಿರಿ. ತೃಪ್ತಿ ಆಗದಿದ್ದರೆ, ಭಾರತದ ಡೇಟಾ ಸಂರಕ್ಷಣಾ ಮಂಡಳಿಗೆ ದೂರು ನೀಡಬಹುದು.',
    agree: 'ನಾನು ಒಪ್ಪುತ್ತೇನೆ',
    aiChoice: 'ಹೌದು, ನನಗೆ ಸಹಾಯ ಮಾಡಲು AI ಬಳಸಿ. ಮೇಲೆ ಹೇಳಿದಂತೆ ನನ್ನ ಮಾಹಿತಿ ಅಮೆರಿಕದ ಆಂಥ್ರೋಪಿಕ್‌ಗೆ ಹೋಗುತ್ತದೆ.',
    aiChoiceHint: 'ಐಚ್ಛಿಕ. ಇದಿಲ್ಲದೆಯೂ ಸಾಥಿ ಕೆಲಸ ಮಾಡುತ್ತದೆ: ಪ್ರಶ್ನೆಗಳು ನಿಗದಿತವಾಗಿರುತ್ತವೆ, ಮತ್ತು ದಾಖಲೆಗಳನ್ನು ಫೈಲ್ ಮಾತ್ರ ನೋಡಿ ಪರಿಶೀಲಿಸಲಾಗುತ್ತದೆ. \'ನಾನು\' ಪುಟದಲ್ಲಿ ಯಾವಾಗ ಬೇಕಾದರೂ ಬದಲಾಯಿಸಬಹುದು.',
  },
  hi: {
    title: 'शुरू करने से पहले: आपकी जानकारी',
    intro: 'साथी मुफ़्त है। हम कभी भी पैसे, बैंक का OTP या आपका UPI PIN नहीं माँगेंगे। हम क्या रखते हैं और क्यों, यह रहा। साथी सिर्फ़ 18 या उससे ज़्यादा उम्र के लोगों के लिए है।',
    items: [
      { data: 'बैंक का प्रस्ताव, कम कमाई वाले महीने का अनुमान और आपका फ़ैसला', why: 'ताकि आप फ़ैसला लेने से पहले किस्तें देख सकें। बैंक देख सकता है कि आपने उसका प्रस्ताव स्वीकार किया या ठुकराया।' },
      { data: 'पैसे की ज़रूरत की तारीख और आपके मासिक खर्च', why: 'आवेदन की तारीखों की तुलना और किस्त के लिए बची रकम का अनुमान लगाने के लिए। आप पुराने अस्वीकृत आवेदन का दस्तावेज़ फिर इस्तेमाल करने के लिए चुन सकते हैं।' },
      { data: 'आपका मोबाइल नंबर', why: 'आपको लॉगिन कराने और आपके आवेदन की जानकारी भेजने के लिए।' },
      { data: 'आपका नाम और भाषा', why: 'आपसे आपकी भाषा में बात करने के लिए।' },
      { data: 'साथी में आपने जो किया उसका रिकॉर्ड', why: 'ताकि आप और हम देख सकें कि कौन सा कदम कब उठाया गया।' },
      {
        data: 'आपका कारोबार: क्या करते हैं, कहाँ, कब से, कितना पैसा चाहिए और क्यों',
        why: 'आपके कारोबार के लिए सही योजनाएँ और कर्ज़ ढूँढने के लिए।',
      },
      {
        data: 'आपकी उम्र, लिंग, सामाजिक वर्ग (SC/ST/OBC), अल्पसंख्यक स्थिति और परिवार की आमदनी',
        why: 'सिर्फ़ इसलिए कि योजनाओं में इनके नियम हैं (जैसे, कुछ सिर्फ़ महिलाओं या SC/ST के लिए हैं)। किसी और काम में नहीं।',
      },
      {
        data: 'सिर्फ़ अगर किसी योजना को चाहिए: आपका पिछड़ा वर्ग समूह और समुदाय, आपका धर्म, क्या आप स्वयं सहायता समूह में हैं, क्या आपका परिवार सफ़ाई का काम करता है, क्या आपके पास ड्राइविंग लाइसेंस है, आपके यहाँ कितने लोग काम करते हैं और क्या आप खाने की चीज़ें बनाते हैं',
        why: 'कुछ निगम और समूह योजनाओं में इनके नियम हैं। तभी पूछा जाता है जब आपको मिल सकने वाली कोई योजना जवाब पर टिकी हो। किसी और काम में नहीं।',
      },
      { data: 'अभी के कर्ज़, और कोई पुराना डिफ़ॉल्ट', why: 'यह दिखाने के लिए कि आपके कर्ज़ असल में कितने महँगे हैं, और क्योंकि योजनाएँ डिफ़ॉल्ट की जाँच करती हैं।' },
      {
        data: 'साथी से आपकी बातचीत',
        why: 'ताकि बातचीत आगे चल सके। सिर्फ़ अगर आप AI के लिए हाँ कहें: जवाब लिखने के लिए आपके संदेश और सहेजे गए जवाब AI बनाने वाली कंपनी एंथ्रोपिक को भेजे जाते हैं।',
      },
      {
        data: 'आपके दस्तावेज़ों की फ़ोटो (आधार, पैन, वोटर आईडी, बिल, प्रमाणपत्र, आपकी फ़ोटो)',
        why: 'उन्हें जाँचने और आपके आवेदन में लगाने के लिए। ताले में (एन्क्रिप्ट करके) रखी जाती हैं। जाँच में फ़ेल हुई फ़ोटो नहीं रखी जाती। सिर्फ़ अगर आप AI के लिए हाँ कहें: फ़ोटो पढ़ने के लिए उसे AI बनाने वाली कंपनी एंथ्रोपिक को भेजा जाता है।',
      },
      {
        data: 'आपका आधार नंबर: सिर्फ़ आख़िरी 4 अंक',
        why: 'बैंक को यह दिखाने के लिए कि आपने कौन सा आधार दिया। पूरा नंबर साथी में कहीं भी न सहेजा जाता है, न दिखाया जाता है। myAadhaar वेबसाइट का मास्क्ड आधार सबसे अच्छा है।',
      },
      { data: 'आपका उद्यम पंजीकरण नंबर, अगर हो', why: 'बैंक और योजनाएँ इसे माँगती हैं।' },
      {
        data: 'आपकी आवेदन फ़ाइल, और उस पर आपकी हाँ',
        why: 'बैंक या दफ़्तर को जो चाहिए, सब एक जगह। फ़ाइल जैसी है, उस पर आपकी हाँ के बिना कुछ नहीं भेजा जाता।',
      },
      {
        data: 'आपके बैंक और UPI ऐप स्टेटमेंट (आया और गया पैसा, खाते का नाम, खाता नंबर के आख़िरी 4 अंक)',
        why: 'आपकी आमदनी निकालने, स्टेटमेंट असली है यह जाँचने और सुरक्षित कर्ज़ की रकम तय करने के लिए। फ़ाइल रखी जाती है ताकि बैंक उसे देख सके। PDF का पासवर्ड फ़ाइल खोलने के लिए एक बार इस्तेमाल होता है, रखा नहीं जाता।',
      },
      {
        data: 'आपके कारोबार के रिकॉर्ड की फ़ोटो (स्वयं सहायता समूह की किताब, दूध की पर्ची, बिल, पासबुक)',
        why: 'आपकी आमदनी के सहायक सबूत के तौर पर, बैंक के देखने के लिए।',
      },
      {
        data: 'भेजने के बाद आपकी आवेदन फ़ाइल: यह आपकी योजना और ज़िले की बैंक शाखा या योजना दफ़्तर को, आपके दस्तावेज़ों और आमदनी के सबूत के साथ जाती है',
        why: 'ताकि वे फ़ैसला कर सकें। उनके सवाल, आपके जवाब, उनका फ़ैसला और कर्ज़ या सब्सिडी की रकम रखी जाती है, ताकि आप हर कदम देख सकें।',
      },
      {
        data: 'सिर्फ़ अगर आप अलग से हाँ कहें: 3, 6 और 12 महीने पर आप समय पर किस्त भर रहे हैं या नहीं',
        why: 'बैंक हमें बताता है, ताकि साथी सीख सके कि कौन सी फ़ाइलें अच्छी रहती हैं और अपनी गाइड को ज़्यादा निष्पक्ष बना सके। आप मना कर सकते हैं, या बाद में रोक सकते हैं।',
      },
      {
        data: 'आपके अपने मोबाइल नंबर पर SMS से याद दिलाना (दिन में ज़्यादा से ज़्यादा 2, रात में कभी नहीं)',
        why: 'जब कुछ बाकी हो, कोई योजना खुले, या बैंक या दफ़्तर आपका इंतज़ार कर रहा हो। SMS में कभी आपका आधार, आमदनी, रकम या लिंक नहीं होता। आवेदन कई दिन अटका रहे तो साथी के किसी सहायक से आपसे संपर्क करने को कहा जाता है।',
      },
      {
        data: 'आवाज़, सिर्फ़ जब आप माइक या स्पीकर दबाएँ',
        why: 'आपके फ़ोन का ब्राउज़र आपकी बात को लिखे शब्दों में बदलता है और जवाब पढ़कर सुनाता है। कुछ फ़ोन पर (Android पर Chrome) ब्राउज़र बनाने वाली कंपनी यह अपने सर्वर पर करती है; साथी को सिर्फ़ लिखे शब्द मिलते हैं।',
      },
      {
        data: 'सिर्फ़ आपकी हाँ पर: कोई सहायक (साइबर कैफ़े, सामुदायिक संसाधन व्यक्ति या बैंक मित्र) आपकी ओर से आवेदन करे',
        why: 'आप अपने फ़ोन पर आए कोड से, या अपने ही फ़ोन पर हाँ कहते हैं। फिर सहायक आपका आवेदन भरकर भेज सकते हैं; उनका हर कदम उनके नाम के साथ आपके इतिहास में दिखता है। उनका स्वयं सहायता समूह महासंघ देख सकता है कि आपका आवेदन कैसा चल रहा है। आप कभी भी सहायक को हटा सकते हैं, और उन्हें उसी समय दिखना बंद हो जाता है।',
      },
      {
        data: 'अगर आपका स्वयं सहायता समूह या समूह उद्यम आवेदन करे: समूह का नाम, सदस्यों के नाम और भूमिका, बचत, सदस्यों को कर्ज़, बैठकें और किताबें',
        why: 'बैंक और समूह योजनाएँ ये माँगते हैं। हर सदस्य अपने फ़ोन पर आए कोड से साझा करने के लिए हाँ कह सकती है; उसका फ़ोन नंबर नहीं रखा जाता। समूह का महासंघ देख सकता है कि आवेदन कैसा चल रहा है।',
      },
      {
        data: 'आपकी फ़ाइल का तैयारी स्कोर, सिर्फ़ आपके कारोबार और पैसे की जानकारी से (आपके लिंग, जाति, धर्म, इलाके या नाम से कभी नहीं)',
        why: 'यह आपको, और जिस बैंक या दफ़्तर को आप फ़ाइल भेजते हैं उसे, दिखाता है कि फ़ाइल कितनी तैयार है और उसे क्या मज़बूत बनाएगा। यह कर्ज़ का फ़ैसला नहीं है। हर महीने यह जाँचने के लिए कि नतीजे बराबर हैं, आपका लिंग, वर्ग और ज़िला बिना नाम के, बहुत लोगों के साथ जोड़कर गिना जाता है; जिन छोटे समूहों से आपकी पहचान हो सके वे कभी नहीं दिखाए जाते।',
      },
      {
        data: 'आपकी जानकारी कहाँ रखी जाती है',
        why: 'भारत में साथी के सर्वर पर। AI एक अलग चुनाव है: जब तक आप हाँ न कहें यह बंद रहता है, और \'मैं\' पेज पर इसे कभी भी बंद कर सकते हैं। सिर्फ़ अगर आप हाँ कहें, तो ये अमेरिका की AI कंपनी एंथ्रोपिक को जाते हैं: आपकी बातचीत और सहेजे गए जवाब, दस्तावेज़ों की फ़ोटो, आमदनी के सारांश के साथ आपके बैंक और UPI लेन-देन, हिसाब की किताबों की फ़ोटो, अभी के कर्ज़, मंज़ूरी से पहले आपकी आवेदन फ़ाइल (आपके नाम और मोबाइल के बिना), और बैंक के सवाल और फ़ैसला। साथी असली आवेदनों के लिए AI तभी चालू करता है जब एंथ्रोपिक लिखकर मान ले कि वह इन्हें 24 घंटे में मिटा देगा। AI बंद करने या जानकारी मिटाने से जो पहले भेजा जा चुका है वह वापस नहीं आता। कुछ फ़ोन पर ब्राउज़र बनाने वाली कंपनी अपने सर्वर पर बोली को लिखे शब्दों में बदलती है, तब आपकी आवाज़ भी भारत से बाहर जाती है।',
      },
    ],
    whoSees: 'सिर्फ़ आप, और जब आप मदद माँगें तब हमारी टीम। आपकी हाँ के बिना और कोई नहीं।',
    kept: 'जब तक आप मिटा न दें। मिटाते ही आपका नंबर, नाम, कारोबार के जवाब, कर्ज़, बातचीत, दस्तावेज़, स्टेटमेंट और आवेदन फ़ाइल हट जाते हैं, बैंक या दफ़्तर को भेजी फ़ाइल भी; किसी भी सहायक की पहुँच बंद हो जाती है। आपकी सहमति का रिकॉर्ड और बिना निजी जानकारी वाला इतिहास सबूत के तौर पर रहता है।',
    rights: ['अपनी जानकारी और उसका रिकॉर्ड देखें', 'नाम और भाषा बदलें', 'अपनी सहमति वापस लें', 'कभी भी अपनी जानकारी मिटाएँ'],
    complain: 'सवाल या शिकायत: हमारे शिकायत अधिकारी को लिखें। संतुष्ट न हों तो भारत के डेटा संरक्षण बोर्ड से शिकायत कर सकते हैं।',
    agree: 'मैं सहमत हूँ',
    aiChoice: 'हाँ, मेरी मदद के लिए AI इस्तेमाल करें। ऊपर बताए अनुसार मेरी जानकारी अमेरिका की एंथ्रोपिक को जाती है।',
    aiChoiceHint: 'ज़रूरी नहीं। साथी इसके बिना भी चलता है: सवाल तय होते हैं, और दस्तावेज़ सिर्फ़ फ़ाइल देखकर जाँचे जाते हैं। \'मैं\' पेज पर इसे कभी भी बदल सकते हैं।',
  },
};

export function getNotice(language: Language) {
  return {
    version: CURRENT_NOTICE_VERSION,
    language,
    ...NOTICES[language],
    grievanceContact: process.env.GRIEVANCE_EMAIL ?? null,
  };
}
