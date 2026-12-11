import { LANGUAGES } from '../db/schema.js';
import { smsTextProblem } from '../sms/sms-safety.js';
import { isTemplateKey, renderSms, SMS_TEMPLATES, type SmsTemplateKey } from './templates.js';

describe('SMS templates', () => {
  const keys = Object.keys(SMS_TEMPLATES) as SmsTemplateKey[];

  it('every template, in every language, passes the safety check and never says "rejected"', () => {
    for (const key of keys) {
      for (const language of LANGUAGES) {
        const text = renderSms(key, language, { scheme: { en: 'PM Mudra loan', kn: 'ಪಿಎಂ ಮುದ್ರಾ ಸಾಲ', hi: 'पीएम मुद्रा लोन' } });
        expect(smsTextProblem(text), `${key} ${language}`).toBeNull();
        expect(text).not.toMatch(/reject|ತಿರಸ್ಕ|अस्वीकार|नामंज़ूर/i);
        expect(text).not.toContain('{');
      }
    }
  });

  it('every nudge and one-off the agent can take has a template', () => {
    for (const kind of ['missing_documents', 'income_proof', 'approval', 'lender_request']) {
      expect(isTemplateKey(`${kind}.remind`)).toBe(true);
      expect(isTemplateKey(`${kind}.follow_up`)).toBe(true);
    }
    expect(isTemplateKey('scheme_window.notify')).toBe(true);
    expect(isTemplateKey('next_option.notify')).toBe(true);
    expect(isTemplateKey('free text')).toBe(false);
    expect(isTemplateKey('toString')).toBe(false);
  });

  it('puts the scheme name in, in the applicant’s language, unless the name would make the text unsafe', () => {
    expect(renderSms('scheme_window.notify', 'kn', { scheme: { en: 'Prerana', kn: 'ಪ್ರೇರಣಾ', hi: 'प्रेरणा' } })).toContain('ಪ್ರೇರಣಾ');
    const unsafe = renderSms('scheme_window.notify', 'en', { scheme: { en: 'Loans up to ₹10 lakh', kn: 'x', hi: 'x' } });
    expect(unsafe).toContain('the scheme you chose');
    expect(smsTextProblem(unsafe)).toBeNull();
  });
});
