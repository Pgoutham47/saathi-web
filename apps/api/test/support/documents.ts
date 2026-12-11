import { deflateSync } from 'node:zlib';
import { verhoeffDigit } from '../../src/documents/aadhaar.js';

/** A valid-looking (Verhoeff-correct) Aadhaar number for tests. Not a real person's. */
export function testAadhaar(first11 = '23456789012') {
  return first11 + verhoeffDigit(first11);
}

/** What a reader sees on an Aadhaar photo whose first 8 digits the phone covered. */
export const coveredAadhaar = (number: string) => `XXXXXXXX${number.slice(-4)}`;

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf: Buffer) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/**
 * A real grayscale PNG. `label` goes in a text chunk: the fake reader in the e2e tests reads it as
 * "what is printed on the document" ({ kind, name, aadhaar }).
 */
export function testPng(width: number, height: number, label?: object, seed = 1) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 0; // grayscale
  const raw = Buffer.alloc((width + 1) * height);
  let x = seed;
  for (let i = 0; i < raw.length; i++) {
    if (i % (width + 1) === 0) continue; // filter byte
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    raw[i] = x & 0xff;
  }
  const parts = [Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr)];
  if (label) parts.push(chunk('tEXt', Buffer.from(`saathi-test\0${JSON.stringify(label)}`, 'latin1')));
  parts.push(chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(parts);
}

/** The label put in a test PNG, or null. */
export function readTestLabel(file: Buffer): Record<string, string> | null {
  const marker = file.indexOf('saathi-test\0', 0, 'latin1');
  if (marker < 0) return null;
  const start = marker + 'saathi-test\0'.length;
  const end = file.indexOf('}', start) + 1;
  return JSON.parse(file.toString('latin1', start, end)) as Record<string, string>;
}

/** A tiny JPEG header claiming a big picture with almost no data: looks blank. */
export function blankJpeg(width = 1200, height = 900) {
  const sof = Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 0xff, width >> 8, width & 0xff, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), sof, Buffer.alloc(2000, 0x80), Buffer.from([0xff, 0xd9])]);
}
