import { normaliseUdyam } from './udyam.js';

describe('Udyam number', () => {
  it('accepts the official format, tidied', () => {
    expect(normaliseUdyam('UDYAM-KR-03-0012345')).toBe('UDYAM-KR-03-0012345');
    expect(normaliseUdyam(' udyam-kr-03-0012345 ')).toBe('UDYAM-KR-03-0012345');
    expect(normaliseUdyam('UDYAMKR030012345')).toBe('UDYAM-KR-03-0012345');
  });
  it('refuses anything else', () => {
    expect(normaliseUdyam('UDYAM-KR-3-12345')).toBeNull();
    expect(normaliseUdyam('UAM-KA03-0012345')).toBeNull();
    expect(normaliseUdyam('')).toBeNull();
  });
});
