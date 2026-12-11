import { randomBytes } from 'node:crypto';
import { openBytes, sealBytes } from './storage.js';

describe('sealing bytes kept in the database', () => {
  const key = randomBytes(32);
  const statement = Buffer.from('Txn Date,Description,Credit\n01-06-2026,UPI/RAVI KUMAR,500.00\n');

  it('stores nothing readable and opens to the same bytes', () => {
    const sealed = sealBytes(statement, key);
    expect(sealed.includes('RAVI KUMAR')).toBe(false);
    expect(openBytes(sealed, key)).toEqual(statement);
  });

  it('uses a fresh IV each time', () => {
    expect(sealBytes(statement, key).equals(sealBytes(statement, key))).toBe(false);
  });

  it('refuses changed bytes or the wrong key', () => {
    const sealed = sealBytes(statement, key);
    sealed[sealed.length - 1] ^= 1;
    expect(() => openBytes(sealed, key)).toThrow();
    expect(() => openBytes(sealBytes(statement, key), randomBytes(32))).toThrow();
  });

  it('still reads rows stored before sealing', () => {
    expect(openBytes(statement, key)).toEqual(statement);
  });
});
