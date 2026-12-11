/**
 * Quick checks on the file itself, before anything reads it: what type it really is (from its bytes,
 * not its name), how big the picture is, and whether it looks blank or very blurry.
 * The phone already checks light and blur before uploading; these checks are the server's own.
 */

export type FileType = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';

export const MAX_FILE_BYTES = 8 * 1024 * 1024;
/** The shorter side of a photo must be at least this many pixels for the words on it to be read. */
export const MIN_SHORT_SIDE = 480;
/**
 * A JPEG or WebP photo of a document has detail: well above this many bytes per pixel.
 * Below it the picture is nearly all one colour (blank, covered, or very blurred).
 */
export const MIN_BYTES_PER_PIXEL = 0.012;

export function sniffType(buf: Buffer): FileType | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (buf.length >= 5 && buf.toString('latin1', 0, 5) === '%PDF-') return 'application/pdf';
  return null;
}

/** Width and height from the image header, or null if it can't be found. */
export function imageSize(buf: Buffer, type: FileType): { width: number; height: number } | null {
  try {
    if (type === 'image/png') return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    if (type === 'image/jpeg') {
      let i = 2;
      while (i + 9 < buf.length) {
        if (buf[i] !== 0xff) return null;
        const marker = buf[i + 1];
        const length = buf.readUInt16BE(i + 2);
        // Start-of-frame markers (not DHT, JPG or DAC) carry the size.
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
          return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
        }
        i += 2 + length;
      }
      return null;
    }
    if (type === 'image/webp') {
      const chunk = buf.toString('latin1', 12, 16);
      if (chunk === 'VP8X') return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
      if (chunk === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      if (chunk === 'VP8L') {
        const bits = buf.readUInt32LE(21);
        return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
      }
    }
  } catch {
    return null;
  }
  return null;
}

export type FileProblem = 'unsupported_type' | 'too_large' | 'too_small' | 'blank_or_blurry';

/** The first problem with the file itself, or null if it can be read. */
export function checkFile(buf: Buffer): { type: FileType; problem: null } | { type: FileType | null; problem: FileProblem } {
  const type = sniffType(buf);
  if (!type) return { type: null, problem: 'unsupported_type' };
  if (buf.length > MAX_FILE_BYTES) return { type, problem: 'too_large' };
  if (type === 'application/pdf') return { type, problem: null };
  const size = imageSize(buf, type);
  if (!size || !size.width || !size.height) return { type, problem: 'unsupported_type' };
  if (Math.min(size.width, size.height) < MIN_SHORT_SIDE) return { type, problem: 'too_small' };
  // Lossy formats only: a PNG's size says less about its detail.
  if (type !== 'image/png' && buf.length / (size.width * size.height) < MIN_BYTES_PER_PIXEL) return { type, problem: 'blank_or_blurry' };
  return { type, problem: null };
}
