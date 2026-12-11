import { testAadhaar, testPng } from '../../test/support/documents.js';
import { checkDocument } from './check.js';
import { reasonText } from './reasons.js';

const photo = testPng(640, 480);
const NAME = 'Lakshmi Ramesh';

describe('Checking one document', () => {
  it('accepts an Aadhaar photo with the first 8 digits covered, keeping only the last 4', () => {
    const outcome = checkDocument(photo, 'aadhaar', { readable: true, kind: 'aadhaar', name: 'LAKSHMI R', aadhaarNumber: 'XXXXXXXX4321' }, NAME);
    expect(outcome).toEqual({ accepted: true, type: 'image/png', aadhaarLast4: '4321', nameCheck: 'matched' });
    expect(checkDocument(photo, 'aadhaar', { readable: true, kind: 'aadhaar', name: NAME, aadhaarNumber: '4321' }, NAME)).toMatchObject({ accepted: true, aadhaarLast4: '4321' });
  });

  it('rejects an Aadhaar photo whose whole number shows, and an Aadhaar PDF', () => {
    const number = testAadhaar();
    const outcome = checkDocument(photo, 'aadhaar', { readable: true, kind: 'aadhaar', name: NAME, aadhaarNumber: number }, NAME);
    expect(outcome).toMatchObject({ accepted: false, reason: 'aadhaar_not_masked' });
    expect(JSON.stringify(outcome)).not.toContain(number.slice(0, 8));
    expect(checkDocument(Buffer.from('%PDF-1.7\n'), 'aadhaar', null, NAME)).toMatchObject({ accepted: false, reason: 'aadhaar_photo_only' });
  });

  it('fails closed: a document the reader could not check is not accepted', () => {
    expect(checkDocument(photo, 'pan', 'failed', NAME)).toMatchObject({ accepted: false, reason: 'check_failed' });
  });

  it('rejects the wrong document, with what it looks like', () => {
    const outcome = checkDocument(photo, 'aadhaar', { readable: true, kind: 'address_proof', name: NAME }, NAME);
    expect(outcome).toMatchObject({ accepted: false, reason: 'wrong_type', values: { found: 'address_proof', expected: 'aadhaar' } });
  });

  it('rejects someone else’s document', () => {
    const outcome = checkDocument(photo, 'pan', { readable: true, kind: 'pan', name: 'Suresh Kumar' }, NAME);
    expect(outcome).toMatchObject({ accepted: false, reason: 'name_mismatch', values: { found: 'Suresh Kumar' } });
  });

  it('rejects an unreadable photo and a misread Aadhaar number', () => {
    expect(checkDocument(photo, 'pan', { readable: false, kind: 'unknown' }, NAME)).toMatchObject({ reason: 'unreadable' });
    const good = testAadhaar();
    const misread = good.slice(0, 11) + String((Number(good[11]) + 1) % 10);
    const outcome = checkDocument(photo, 'aadhaar', { readable: true, kind: 'aadhaar', name: NAME, aadhaarNumber: misread }, NAME);
    expect(outcome).toMatchObject({ accepted: false, reason: 'aadhaar_unclear' });
  });

  it('without a reader, only the file is checked', () => {
    expect(checkDocument(photo, 'quotation', null, NAME)).toEqual({ accepted: true, type: 'image/png', aadhaarLast4: null, nameCheck: 'not_checked' });
    expect(checkDocument(testPng(100, 100), 'quotation', null, NAME)).toMatchObject({ accepted: false, reason: 'too_small' });
  });

  it('a photo of a person needs no name', () => {
    expect(checkDocument(photo, 'photo', { readable: true, kind: 'photo' }, NAME)).toMatchObject({ accepted: true });
  });

  it('gives the reason in all three languages', () => {
    const text = reasonText('wrong_type', { found: { en: 'bill', kn: 'ಬಿಲ್', hi: 'बिल' }, expected: { en: 'Aadhaar card', kn: 'ಆಧಾರ್ ಕಾರ್ಡ್', hi: 'आधार कार्ड' } });
    expect(text.en).toBe('This is not your Aadhaar card. It looks like: bill. Please upload your Aadhaar card.');
    expect(text.kn).toContain('ಆಧಾರ್ ಕಾರ್ಡ್');
    expect(text.hi).toContain('आधार कार्ड');
  });
});
