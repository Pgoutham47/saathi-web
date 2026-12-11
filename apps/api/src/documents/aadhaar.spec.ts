import { testAadhaar } from '../../test/support/documents.js';
import { aadhaarLast4, isValidAadhaar, maskedAadhaar, redactAadhaar, verhoeffDigit } from './aadhaar.js';

describe('Aadhaar numbers', () => {
  it('checks the Verhoeff check digit', () => {
    const good = testAadhaar();
    expect(isValidAadhaar(good)).toBe(true);
    expect(isValidAadhaar(`${good.slice(0, 4)} ${good.slice(4, 8)} ${good.slice(8)}`)).toBe(true);
    // One digit misread: caught.
    const wrong = good.slice(0, 11) + String((Number(good[11]) + 1) % 10);
    expect(isValidAadhaar(wrong)).toBe(false);
    // Swapped neighbours: caught too.
    expect(isValidAadhaar(good[0] + good[2] + good[1] + good.slice(3))).toBe(false);
  });

  it('refuses numbers starting with 0 or 1, and wrong lengths', () => {
    const zero = '0' + '1234567890';
    expect(isValidAadhaar(zero + verhoeffDigit(zero))).toBe(false);
    expect(isValidAadhaar('23456789')).toBe(false);
  });

  it('keeps only the last 4 digits', () => {
    const good = testAadhaar();
    expect(aadhaarLast4(good)).toBe(good.slice(-4));
    expect(aadhaarLast4('123')).toBeNull();
    expect(maskedAadhaar('1234')).toBe('XXXX XXXX 1234');
  });

  it('hides Aadhaar numbers in free text', () => {
    const good = testAadhaar();
    const text = `my number is ${good.slice(0, 4)} ${good.slice(4, 8)} ${good.slice(8)}, call me`;
    const redacted = redactAadhaar(text);
    expect(redacted).toBe(`my number is XXXX XXXX ${good.slice(-4)}, call me`);
    expect(redacted).not.toContain(good.slice(0, 8));
  });
});
