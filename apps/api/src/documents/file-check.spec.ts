import { blankJpeg, testPng } from '../../test/support/documents.js';
import { checkFile, imageSize, sniffType } from './file-check.js';

describe('File checks', () => {
  it('knows the type from the bytes, not the name', () => {
    expect(sniffType(testPng(10, 10))).toBe('image/png');
    expect(sniffType(blankJpeg())).toBe('image/jpeg');
    expect(sniffType(Buffer.from('%PDF-1.7\n...'))).toBe('application/pdf');
    expect(sniffType(Buffer.from('MZ\x90\x00 an exe'))).toBeNull();
    expect(sniffType(Buffer.from('<html>'))).toBeNull();
  });

  it('reads the picture size', () => {
    expect(imageSize(testPng(640, 480), 'image/png')).toEqual({ width: 640, height: 480 });
    expect(imageSize(blankJpeg(1200, 900), 'image/jpeg')).toEqual({ width: 1200, height: 900 });
  });

  it('accepts a clear photo and a PDF', () => {
    expect(checkFile(testPng(640, 480)).problem).toBeNull();
    expect(checkFile(Buffer.from('%PDF-1.7\n...')).problem).toBeNull();
  });

  it('rejects other types, small photos, blank photos and big files', () => {
    expect(checkFile(Buffer.from('hello')).problem).toBe('unsupported_type');
    expect(checkFile(testPng(300, 200)).problem).toBe('too_small');
    expect(checkFile(blankJpeg()).problem).toBe('blank_or_blurry');
    expect(checkFile(Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(9 * 1024 * 1024)])).problem).toBe('too_large');
  });
});
