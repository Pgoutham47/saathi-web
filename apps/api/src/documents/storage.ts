import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Injectable, Logger } from '@nestjs/common';

/**
 * Where document files are kept: a local folder (git-ignored), each file encrypted with AES-256-GCM.
 * A document photo (an Aadhaar card most of all) is never written to disk in plain form.
 *
 * DOCUMENT_STORAGE_DIR: the folder (default ./storage/documents).
 * DOCUMENT_KEY: 32 random bytes, base64 (openssl rand -base64 32). Required in production;
 * in development a key is derived from OTP_SECRET.
 */
@Injectable()
export class DocumentStorage {
  private readonly logger = new Logger(DocumentStorage.name);
  private readonly dir = resolve(process.env.DOCUMENT_STORAGE_DIR ?? 'storage/documents');
  private readonly key = documentKey();

  async put(file: Buffer): Promise<string> {
    const key = randomUUID();
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const body = Buffer.concat([cipher.update(file), cipher.final()]);
    await mkdir(this.dir, { recursive: true, mode: 0o700 });
    // Layout: version byte, IV, auth tag, encrypted bytes.
    await writeFile(this.path(key), Buffer.concat([Buffer.from([1]), iv, cipher.getAuthTag(), body]), { mode: 0o600 });
    return key;
  }

  async get(key: string): Promise<Buffer> {
    const stored = await readFile(this.path(key));
    const decipher = createDecipheriv('aes-256-gcm', this.key, stored.subarray(1, 13));
    decipher.setAuthTag(stored.subarray(13, 29));
    return Buffer.concat([decipher.update(stored.subarray(29)), decipher.final()]);
  }

  async remove(key: string) {
    await rm(this.path(key), { force: true }).catch((e: unknown) => this.logger.warn(`Could not remove a document file: ${String(e)}`));
  }

  private path(key: string) {
    if (!/^[0-9a-f-]{36}$/.test(key)) throw new Error('Bad storage key');
    return join(this.dir, `${key}.bin`);
  }
}

/** Marks bytes sealed by sealBytes, so older plain rows can still be read. */
const SEALED = Buffer.from('SAATHI-SEALED-1:');

/**
 * Encrypts bytes kept in the database (bank statements, passbook photos) with the same key and layout as document
 * files, so a database dump or backup never holds them in plain form.
 */
export function sealBytes(plain: Buffer, key = documentKey()): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([SEALED, iv, cipher.getAuthTag(), body]);
}

/** Opens bytes from sealBytes; plain bytes from before sealing are returned as they are. */
export function openBytes(stored: Buffer, key = documentKey()): Buffer {
  if (!stored.subarray(0, SEALED.length).equals(SEALED)) return stored;
  const rest = stored.subarray(SEALED.length);
  const decipher = createDecipheriv('aes-256-gcm', key, rest.subarray(0, 12));
  decipher.setAuthTag(rest.subarray(12, 28));
  return Buffer.concat([decipher.update(rest.subarray(28)), decipher.final()]);
}

export function documentKey(): Buffer {
  const configured = process.env.DOCUMENT_KEY;
  if (configured) {
    const key = Buffer.from(configured, 'base64');
    if (key.length !== 32) throw new Error('DOCUMENT_KEY must be 32 bytes, base64-encoded (openssl rand -base64 32).');
    return key;
  }
  if (process.env.NODE_ENV === 'production') throw new Error('Set DOCUMENT_KEY: document files are encrypted with it.');
  const secret = process.env.OTP_SECRET ?? 'development-only-document-key';
  return Buffer.from(hkdfSync('sha256', secret, 'saathi', 'document-storage', 32));
}

export const sha256 = (file: Buffer) => createHash('sha256').update(file).digest('hex');
