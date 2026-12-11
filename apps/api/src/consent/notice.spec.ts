import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CURRENT_NOTICE_VERSION, NOTICES } from './notice.js';

// Every notice version people agree to is kept word for word in notices/<version>.json (DPDP Act s.6: proof of what was
// agreed to). The text can't change without a new version, and a new version can't ship without its archived copy.
const file = resolve(import.meta.dirname, '../../notices', `${CURRENT_NOTICE_VERSION}.json`);

describe('privacy notice archive', () => {
  it('keeps the exact text of the current notice version', () => {
    if (process.env.WRITE_NOTICE_ARCHIVE === '1' && !existsSync(file)) {
      writeFileSync(file, JSON.stringify({ version: CURRENT_NOTICE_VERSION, notices: NOTICES }, null, 2) + '\n');
    }
    expect(existsSync(file), `No archived copy of notice ${CURRENT_NOTICE_VERSION}: see notices/README.md`).toBe(true);
    const archived = JSON.parse(readFileSync(file, 'utf8'));
    expect(archived.version).toBe(CURRENT_NOTICE_VERSION);
    // A failure here means the text changed: raise CURRENT_NOTICE_VERSION instead of editing a published notice.
    expect(archived.notices).toEqual(NOTICES);
  });
});
