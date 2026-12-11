import { createHash, verify, X509Certificate } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { SignatureInfo } from '../types.js';
import { children, isConstructed, oid, raw, read, time, value, type Node } from './der.js';

/**
 * Checks the bank's digital signature on a PDF e-statement.
 *
 * A signed PDF names the bytes it signed (/ByteRange: everything except the signature itself) and carries a CMS
 * (PKCS#7) signature over them. We hash those bytes, compare with the hash the bank signed, check the signature with
 * the certificate inside, and check that nothing was added to the file after it was signed.
 * Whether the certificate belongs to a real bank is checked against INCOME_TRUSTED_CERTS (a PEM file with the
 * certifying authorities' certificates, e.g. India's CCA root); without that file the chain is "unchecked".
 */

const HASHES: Record<string, string> = {
  '1.3.14.3.2.26': 'sha1',
  '2.16.840.1.101.3.4.2.1': 'sha256',
  '2.16.840.1.101.3.4.2.2': 'sha384',
  '2.16.840.1.101.3.4.2.3': 'sha512',
};
const SIGNED_DATA = '1.2.840.113549.1.7.2';
const MESSAGE_DIGEST = '1.2.840.113549.1.9.4';
const SIGNING_TIME = '1.2.840.113549.1.9.5';

/** Tools people use to change PDFs. Banks make statements with report servers, not these. */
const EDITORS =
  /ilovepdf|sejda|pdfescape|smallpdf|foxit phantom|pdf-xchange|nitro pro|pdfelement|libreoffice|openoffice|microsoft.{0,10}word|canva|photoshop|inkscape|pdffiller|dochub|pdf candy|hipdf|soda pdf/i;

const BYTE_RANGE = /\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g;

export function checkPdfSignature(pdf: Buffer, trusted: X509Certificate[] | null = trustedCerts()): SignatureInfo {
  const text = pdf.toString('latin1');
  const editedWith = editingTool(text);
  const ranges = [...text.matchAll(BYTE_RANGE)].map((m) => m.slice(1, 5).map(Number));
  if (!ranges.length) return { state: 'none', ...(editedWith && { editedWith }) };

  // The last signature covers the most of the file.
  const [a1, b1, a2, b2] = ranges.reduce((best, r) => (r[2] + r[3] > best[2] + best[3] ? r : best));
  const base: SignatureInfo = { state: 'invalid', ...(editedWith && { editedWith }) };
  if (a1 !== 0 || a2 <= b1 || a2 + b2 > pdf.length || pdf[b1] !== 0x3c /* < */ || pdf[a2 - 1] !== 0x3e /* > */) {
    return { ...base, problem: 'unreadable' };
  }

  let cms: ReturnType<typeof readCms>;
  try {
    // The gap must be hex only: Buffer.from(…, 'hex') stops quietly at the first other character, which could hide tricks.
    const hex = pdf.subarray(b1 + 1, a2 - 1).toString('latin1').replace(/\s+/g, '');
    if (!/^[0-9a-fA-F]*$/.test(hex) || hex.length % 2) throw new Error('not hex');
    const der = Buffer.from(hex, 'hex');
    cms = readCms(der);
  } catch {
    return { ...base, problem: 'unreadable' };
  }
  const info: SignatureInfo = { ...base, signer: cms.signer, issuer: cms.issuer, signedAt: cms.signedAt };

  const hash = createHash(cms.hash).update(pdf.subarray(0, b1)).update(pdf.subarray(a2, a2 + b2)).digest();
  if (cms.messageDigest && !hash.equals(cms.messageDigest)) return { ...info, problem: 'digest_mismatch' };

  // With signed attributes the bank signed those (they hold the hash); without, it signed the bytes themselves.
  const signed = cms.signedAttrs ?? Buffer.concat([pdf.subarray(0, b1), pdf.subarray(a2, a2 + b2)]);
  let ok = false;
  try {
    ok = verify(cms.hash, signed, cms.cert.publicKey, cms.signature);
  } catch {
    ok = false;
  }
  if (!ok) return { ...info, problem: 'bad_signature' };

  // Anything saved after the signed bytes (other than line endings) means the file was changed after signing.
  if (pdf.subarray(a2 + b2).toString('latin1').trim().length > 0) return { ...info, problem: 'changed_after_signing' };

  return { ...info, state: 'valid', chain: chainState(cms.cert, cms.certs, trusted) };
}

function editingTool(text: string): string | undefined {
  const producers = [...text.matchAll(/\/(?:Producer|Creator)\s*\(([^)]{1,200})\)/g)].map((m) => m[1]);
  return producers.find((p) => EDITORS.test(p))?.slice(0, 80);
}

/** Reads the parts of a CMS SignedData we need. */
function readCms(der: Buffer) {
  const contentInfo = children(read(der));
  if (oid(contentInfo[0]) !== SIGNED_DATA) throw new Error('not signed data');
  const signedData = children(children(contentInfo[1])[0]);
  // version, digestAlgorithms, encapContentInfo, [0] certificates?, [1] crls?, signerInfos
  const certNode = signedData.find((n) => n.tag === 0xa0);
  const certs = certNode ? children(certNode).map((c) => new X509Certificate(raw(c))) : [];
  const signerInfo = children(signedData.at(-1)!)[0];
  const fields = children(signerInfo);
  // version, sid, digestAlgorithm, [0] signedAttrs?, signatureAlgorithm, signature, [1] unsignedAttrs?
  const sid = fields[1];
  const hashOid = oid(children(fields[2])[0]);
  const hash = HASHES[hashOid];
  if (!hash) throw new Error('unknown hash');
  const attrsNode: Node | undefined = fields[3].tag === 0xa0 ? fields[3] : undefined;
  const signature = value(fields.find((n, i) => i > 3 && n.tag === 0x04)!);

  let messageDigest: Buffer | undefined;
  let signedAt: string | undefined;
  let signedAttrs: Buffer | undefined;
  if (attrsNode) {
    // The signature is over the attributes encoded as a SET (tag 0x31), not the [0] they are stored under.
    signedAttrs = Buffer.from(raw(attrsNode));
    signedAttrs[0] = 0x31;
    for (const attr of children(attrsNode)) {
      const [type, values] = children(attr);
      const first = children(values)[0];
      if (oid(type) === MESSAGE_DIGEST) messageDigest = Buffer.from(value(first));
      if (oid(type) === SIGNING_TIME) signedAt = time(first);
    }
  }

  const cert = findSigner(sid, certs);
  if (!cert) throw new Error('no signer certificate');
  return { certs, cert, hash, signature, signedAttrs, messageDigest, signedAt, signer: commonName(cert.subject), issuer: commonName(cert.issuer) };
}

function findSigner(sid: Node, certs: X509Certificate[]) {
  if (isConstructed(sid) && sid.tag === 0x30) {
    // IssuerAndSerialNumber
    const serial = value(children(sid)[1]).toString('hex').replace(/^0+/, '').toUpperCase();
    const found = certs.find((c) => c.serialNumber.replace(/^0+/, '').toUpperCase() === serial);
    if (found) return found;
  }
  return certs.find((c) => !c.ca) ?? certs[0];
}

function commonName(dn: string) {
  const line = (key: string) => dn.split('\n').find((l) => l.startsWith(`${key}=`))?.slice(key.length + 1);
  return (line('CN') ?? line('O') ?? dn).slice(0, 120);
}

/** Follows the certificates up to one we trust. */
function chainState(leaf: X509Certificate, pool: X509Certificate[], trusted: X509Certificate[] | null): SignatureInfo['chain'] {
  if (!trusted) return 'unchecked';
  let current = leaf;
  for (let depth = 0; depth < 6; depth++) {
    if (trusted.some((t) => t.fingerprint256 === current.fingerprint256)) return 'trusted';
    const anchor = trusted.find((t) => current.checkIssued(t) && current.verify(t.publicKey));
    if (anchor) return 'trusted';
    const next = pool.find((c) => c !== current && current.checkIssued(c) && current.verify(c.publicKey));
    if (!next) return 'untrusted';
    current = next;
  }
  return 'untrusted';
}

let cache: { path: string; certs: X509Certificate[] } | null = null;

/** The certificates in INCOME_TRUSTED_CERTS, or null when it isn't set. */
export function trustedCerts(): X509Certificate[] | null {
  const path = process.env.INCOME_TRUSTED_CERTS;
  if (!path) return null;
  if (cache?.path !== path) {
    const pems = readFileSync(path, 'utf8').match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) ?? [];
    cache = { path, certs: pems.map((p) => new X509Certificate(p)) };
  }
  return cache.certs;
}
