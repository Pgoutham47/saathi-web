/**
 * Test-only helpers: write a simple PDF with text at fixed places, and sign it the way banks do
 * (a detached CMS/PKCS#7 signature over the /ByteRange), with a throwaway test certifying authority.
 * Nothing here is used by the app itself.
 */
import { createHash, generateKeyPairSync, sign, type KeyObject } from 'node:crypto';

// ---------------------------------------------------------------------------
// DER writer

function len(n: number) {
  if (n < 0x80) return Buffer.from([n]);
  const bytes: number[] = [];
  for (let v = n; v > 0; v = Math.floor(v / 256)) bytes.unshift(v & 0xff);
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}
const tlv = (tag: number, ...parts: Buffer[]) => {
  const v = Buffer.concat(parts);
  return Buffer.concat([Buffer.from([tag]), len(v.length), v]);
};
const seq = (...p: Buffer[]) => tlv(0x30, ...p);
const set = (...p: Buffer[]) => tlv(0x31, ...p);
const ctx = (n: number, ...p: Buffer[]) => tlv(0xa0 + n, ...p);
const NULL = Buffer.from([0x05, 0x00]);
const octet = (b: Buffer) => tlv(0x04, b);
const utf8 = (s: string) => tlv(0x0c, Buffer.from(s, 'utf8'));
const printable = (s: string) => tlv(0x13, Buffer.from(s, 'latin1'));
const bool = (b: boolean) => tlv(0x01, Buffer.from([b ? 0xff : 0]));
function int(n: number) {
  const bytes: number[] = [];
  for (let v = n; v > 0 || !bytes.length; v = Math.floor(v / 256)) bytes.unshift(v & 0xff);
  if (bytes[0] & 0x80) bytes.unshift(0);
  return tlv(0x02, Buffer.from(bytes));
}
function oid(s: string) {
  const [a, b, ...rest] = s.split('.').map(Number);
  const out = [a * 40 + b];
  for (const n of rest) {
    const chunk = [n & 0x7f];
    for (let v = Math.floor(n / 128); v > 0; v = Math.floor(v / 128)) chunk.unshift((v & 0x7f) | 0x80);
    out.push(...chunk);
  }
  return tlv(0x06, Buffer.from(out));
}
function utc(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  const s = `${p(d.getUTCFullYear() % 100)}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
  return tlv(0x17, Buffer.from(s, 'latin1'));
}

const SHA256 = seq(oid('2.16.840.1.101.3.4.2.1'), NULL);
const SHA256_RSA = seq(oid('1.2.840.113549.1.1.11'), NULL);
const RSA = seq(oid('1.2.840.113549.1.1.1'), NULL);

// ---------------------------------------------------------------------------
// Certificates

export interface TestCert {
  der: Buffer;
  pem: string;
  key: KeyObject;
  name: Buffer;
  serial: number;
}

const dn = (org: string, cn: string) =>
  seq(set(seq(oid('2.5.4.6'), printable('IN'))), set(seq(oid('2.5.4.10'), utf8(org))), set(seq(oid('2.5.4.3'), utf8(cn))));

function makeCert(subject: Buffer, serial: number, issuer: { name: Buffer; key: KeyObject } | null, ca: boolean): TestCert {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const now = Date.now();
  const extensions = ca ? [ctx(3, seq(seq(oid('2.5.29.19'), bool(true), octet(seq(bool(true))))))] : [];
  const tbs = seq(
    ctx(0, int(2)),
    int(serial),
    SHA256_RSA,
    issuer?.name ?? subject,
    seq(utc(new Date(now - 86_400_000 * 30)), utc(new Date(now + 86_400_000 * 3650))),
    subject,
    publicKey.export({ type: 'spki', format: 'der' }),
    ...extensions,
  );
  const signature = sign('sha256', tbs, issuer?.key ?? privateKey);
  const der = seq(tbs, SHA256_RSA, tlv(0x03, Buffer.from([0]), signature));
  const pem = `-----BEGIN CERTIFICATE-----\n${der.toString('base64').replace(/(.{64})/g, '$1\n')}\n-----END CERTIFICATE-----\n`;
  return { der, pem, key: privateKey, name: subject, serial };
}

export interface TestSigner {
  ca: TestCert;
  leaf: TestCert;
}

/** A throwaway certifying authority and a signing certificate under it, named for the given bank. */
export function makeTestSigner(bankName: string): TestSigner {
  const ca = makeCert(dn('Saathi Test Certifying Authority', 'Saathi Test CA'), 1, null, true);
  const leaf = makeCert(dn(bankName, `${bankName.toUpperCase()} (TEST)`), 4097, ca, false);
  return { ca, leaf };
}

/** A self-signed certificate, as someone faking a statement might make. */
export function makeSelfSigned(name: string): TestSigner {
  const leaf = makeCert(dn(name, name.toUpperCase()), 77, null, false);
  return { ca: leaf, leaf };
}

function cmsSign(data: Buffer, signer: TestSigner, at: Date) {
  const digest = createHash('sha256').update(data).digest();
  const attrs = [
    seq(oid('1.2.840.113549.1.9.3'), set(oid('1.2.840.113549.1.7.1'))),
    seq(oid('1.2.840.113549.1.9.5'), set(utc(at))),
    seq(oid('1.2.840.113549.1.9.4'), set(octet(digest))),
  ];
  const attrSet = set(...attrs);
  const signature = sign('sha256', attrSet, signer.leaf.key);
  const signerInfo = seq(int(1), seq(signer.ca.name, int(signer.leaf.serial)), SHA256, ctx(0, ...attrs), RSA, octet(signature));
  const certs = signer.ca === signer.leaf ? [signer.leaf.der] : [signer.leaf.der, signer.ca.der];
  const signedData = seq(int(1), set(SHA256), seq(oid('1.2.840.113549.1.7.1')), ctx(0, ...certs), set(signerInfo));
  return seq(oid('1.2.840.113549.1.7.2'), ctx(0, signedData));
}

// ---------------------------------------------------------------------------
// PDF writer

export interface PdfText {
  x: number;
  y: number;
  text: string;
  size?: number;
  bold?: boolean;
}

export interface PdfOptions {
  title?: string;
  producer?: string;
  signer?: TestSigner;
  signedAt?: Date;
}

const escape = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`);
const pdfDate = (d: Date) => `D:${d.toISOString().replace(/[-:T]/g, '').slice(0, 14)}Z`;
const SIG_HEX = 16384;
const BR_PLACEHOLDER = '/ByteRange [0 0000000000 0000000000 0000000000]';

/** A PDF with one Helvetica text item per entry, A4 pages, uncompressed (so tests can edit it the way a forger would). */
export function buildPdf(pages: PdfText[][], options: PdfOptions = {}): Buffer {
  const objects: string[] = [];
  const add = (body: string) => objects.push(body) && objects.length;
  const signedAt = options.signedAt ?? new Date();

  const catalog = add('');
  const pagesObj = add('');
  const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const bold = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const info = add(
    `<< /Title (${escape(options.title ?? 'Account Statement')}) /Producer (${escape(options.producer ?? 'JasperReports Library version 6.20.0')}) /CreationDate (${pdfDate(signedAt)}) >>`,
  );
  const sig = options.signer
    ? add(`<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /adbe.pkcs7.detached ${BR_PLACEHOLDER} /Contents <${'0'.repeat(SIG_HEX)}> /M (${pdfDate(signedAt)}) >>`)
    : 0;

  const pageIds: number[] = [];
  let widget = 0;
  pages.forEach((items, i) => {
    const stream = items
      .map((t) => `BT /${t.bold ? 'F2' : 'F1'} ${t.size ?? 8} Tf 1 0 0 1 ${t.x.toFixed(2)} ${t.y.toFixed(2)} Tm (${escape(t.text)}) Tj ET`)
      .join('\n');
    const content = add(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`);
    const page = add('');
    pageIds.push(page);
    if (i === 0 && sig) widget = add(`<< /Type /Annot /Subtype /Widget /FT /Sig /T (Signature1) /V ${sig} 0 R /Rect [0 0 0 0] /F 132 /P ${page} 0 R >>`);
    objects[page - 1] =
      `<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${font} 0 R /F2 ${bold} 0 R >> >> /Contents ${content} 0 R` +
      (i === 0 && widget ? ` /Annots [${widget} 0 R]` : '') +
      ' >>';
  });
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R${widget ? ` /AcroForm << /Fields [${widget} 0 R] /SigFlags 3 >>` : ''} >>`;
  objects[pagesObj - 1] = `<< /Type /Pages /Kids [${pageIds.map((p) => `${p} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let out = '%PDF-1.7\n%\xe2\xe3\xcf\xd3\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out, 'latin1'));
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  const pdf = Buffer.from(out, 'latin1');
  if (!options.signer) return pdf;

  const contentsAt = pdf.indexOf(`/Contents <${'0'.repeat(16)}`, 0, 'latin1') + '/Contents '.length;
  const contentsEnd = contentsAt + SIG_HEX + 2;
  const range = [0, contentsAt, contentsEnd, pdf.length - contentsEnd];
  const filled = `/ByteRange [${range.map((n) => String(n).padStart(10, ' ')).join(' ')}]`.replace('[         0', '[0');
  const brAt = pdf.indexOf(BR_PLACEHOLDER, 0, 'latin1');
  pdf.write(filled.padEnd(BR_PLACEHOLDER.length, ' '), brAt, 'latin1');

  const cms = cmsSign(Buffer.concat([pdf.subarray(0, contentsAt), pdf.subarray(contentsEnd)]), options.signer, signedAt);
  const hex = cms.toString('hex');
  if (hex.length > SIG_HEX) throw new Error('signature too big for its placeholder');
  pdf.write(hex, contentsAt + 1, 'latin1');
  return pdf;
}
