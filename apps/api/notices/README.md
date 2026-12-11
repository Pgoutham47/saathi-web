# Privacy notices, as published

One file per notice version: the exact text in every language that people saw when they agreed. A consent record
(`consents.notice_version`) points at one of these files, so we can always show what someone agreed to (DPDP Act s.6).

- Never edit or delete a file here.
- Changed the notice text in `src/consent/notice.ts`? Raise `CURRENT_NOTICE_VERSION`, then write the new file with
  `WRITE_NOTICE_ARCHIVE=1 pnpm vitest run src/consent/notice.spec.ts`. The test fails until you do.
- Versions 2026-12-v1 to v5 were used only in development and testing, before the pilot. Their texts were not kept;
  the change list is in the comments at the top of `src/consent/notice.ts`.
