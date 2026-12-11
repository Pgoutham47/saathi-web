import { assertSafeSms, smsTextProblem, UnsafeSmsError } from './sms-safety.js';

describe('SMS safety', () => {
  it('allows a plain reminder', () => {
    expect(smsTextProblem('Saathi: a few documents are still missing. Open Saathi and add them.')).toBeNull();
    expect(smsTextProblem('ಸಾಥಿ: ನಿಮ್ಮ ಅರ್ಜಿ ಸಿದ್ಧವಾಗಿದೆ.')).toBeNull();
    expect(smsTextProblem('Saathi: 2 documents left.')).toBeNull();
  });

  it('refuses an Aadhaar number in any spacing', () => {
    expect(smsTextProblem('Your Aadhaar 234567890123 was read')).toBe('long_number');
    expect(smsTextProblem('Aadhaar 2345 6789 0123')).toBe('long_number');
    expect(smsTextProblem('Aadhaar 2345-6789-0123')).toBe('long_number');
  });

  it('refuses phone numbers and amounts', () => {
    expect(smsTextProblem('Call 9876543210')).toBe('long_number');
    expect(smsTextProblem('Your income is 38,333 a month')).toBe('long_number');
    expect(smsTextProblem('Loan of 1,74,000 approved')).toBe('long_number');
    expect(smsTextProblem('Income ₹900')).toBe('money');
    expect(smsTextProblem('Rs 900 a week')).toBe('money');
    expect(smsTextProblem('ಆದಾಯ ರೂ 900')).toBe('money');
    expect(smsTextProblem('2 लाख का लोन')).toBe('money');
  });

  it('refuses links and empty or long texts', () => {
    expect(smsTextProblem('Open https://saathi.example/x')).toBe('link');
    expect(smsTextProblem('Go to www.example')).toBe('link');
    expect(smsTextProblem('see saathi.in now')).toBe('link');
    expect(smsTextProblem('  ')).toBe('empty');
    expect(smsTextProblem('a'.repeat(321))).toBe('too_long');
  });

  it('throws a typed error', () => {
    expect(() => assertSafeSms('Aadhaar 234567890123')).toThrow(UnsafeSmsError);
  });
});
