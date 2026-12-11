# Pilot runbook (Phase 8)

**The pilot:** one Karnataka district, one partner lender branch. Real business owners and SHGs. The goal is files
that go from start to a lender's decision, and the first real "Following the money" numbers.

Related: `docs/PRODUCTION.md` (servers, settings, backups, monitoring), `docs/DATA_PROTECTION.md` (the law and the
decisions still open).

## 1. Who does what

| Role | Who | Does |
| --- | --- | --- |
| **Pilot lead** | you | Owns the pilot, the partner relationship, and every "go / no go" call. |
| **Admin 1, Admin 2** | two different people (both `admin` accounts) | Set up branches, routes and staff. Approve schemes: one writes, the *other* approves. Run the weekly numbers. |
| **On-call engineer** | one named person each week | Watches alerts, deploys, restores, and is the first responder to incidents. |
| **Grievance officer** | named in the notice (`GRIEVANCE_EMAIL`) | Answers complaints and data requests (target 7 days, legal limit 90 days). Leads breach notices with the pilot lead. |
| **Branch officer(s)** | at the partner branch (`lender` accounts) | Work the files on `/desk`: ask for documents, decide, record the loan. |
| **Field helpers** | CRPs, bank mitras, cyber cafés (helpers, set up by the federation) | Help people apply, with each person's yes. |
| **Federation staff** | the district SHG federation (`federation` accounts) | Register helpers, follow their groups' progress. |

Two admins are required: a scheme can't go live on one person's word.

## 2. Launch checklist

Tick each before the first real person signs in.

**Legal and partners**
- [ ] A lawyer has read `docs/DATA_PROTECTION.md`, the notice (v6) and the partner agreement.
- [ ] Decisions 4.1–4.4 in `docs/DATA_PROTECTION.md` are made and written down.
- [ ] The partner agreement is signed. It must say:
  - what the branch receives
  - that their loan file is their own record
  - who to call
  - how a breach is reported between you
- [ ] The grievance officer is named. `GRIEVANCE_EMAIL` is a real mailbox, read daily.
- [ ] The Kannada and Hindi notices are checked by native speakers. If anything changed, the notice version is
      raised and archived (see `apps/api/notices/README.md`).
- [ ] Processor contracts are in place: hosting, SMS provider, NestJS Observe. Anthropic too, only if `claude`
      modes will be used, which is not recommended for the pilot.

**Production** (`docs/PRODUCTION.md`)
- [ ] The server is in Mumbai and `https://<site>/api/health` is OK.
- [ ] The API started with no settings errors. Warnings were read and accepted.
- [ ] `AGENT_MODE=scripted`, `DOCUMENT_READER=none` (or a signed Anthropic DPA).
- [ ] **The SMS provider is built and tested.** It needs DLT registration, a sender id, approved templates for the
      sign-in code and the reminders, and a test send to a team phone. This blocks the launch.
- [ ] `DOCUMENT_KEY` and the backup private key are stored offline with two people.
- [ ] The first backup has run, and a restore test passed (`deploy/backup/restore.sh`).
- [ ] Observe is linked, and the alerts and outside uptime check are set up and tested (trigger one on purpose).
- [ ] `STAFF_PASSWORD` is not set on the server.

**Accounts and set-up** (sections 3–4)
- [ ] Two admin accounts exist, and each admin has signed in once.
- [ ] The partner branch, its route(s) and officer accounts are set up, and an officer can see a test file.
- [ ] Schemes are approved by the second admin.
- [ ] The federation and helpers are registered.

**Dress rehearsal** (on production, with team phones, then delete)
- [ ] Sign in by SMS. Answer the questions, upload documents, send the file.
- [ ] The officer asks for a document; the applicant replies; the officer decides and records the loan.
- [ ] The test person uses "Delete my data", and the file disappears from the desk.
- [ ] The pilot numbers (`/admin/reports`) show the test file. The CSVs download and open in a spreadsheet.

## 3. Staff accounts, the partner branch and routes

**Staff accounts.** Staff can't sign themselves up. On the server, create each one (it asks for the password
without showing it):

```bash
cd /opt/saathi/deploy
docker compose -f docker-compose.prod.yml --profile tools run --rm -it migrate \
  node dist/scripts/create-staff.js officer@partnerbank.in lender "Officer name"
```

The roles are `admin`, `lender`, `agency` and `federation`. Give each person their own account. Never share one.

**The branch and routes.** Sign in as an admin and open **`/desk/admin`**.

1. **Add the organisation:**
   - kind **Lender**
   - a short code (for example `canara-kolar-main`)
   - the branch's name and district
2. **Add members:** the officer's email (the account from above) and the branch code. The officer now sees that
   branch's files only.
3. **Add routes.** A route says which desk gets which file:
   - `@lender`: the default for every bank-loan scheme (MUDRA, Stand-Up India, PM SVANidhi, PM Vishwakarma, SHG
     bank linkage) and plain bank loans.
   - `bank_loan`: plain bank loans only.
   - a scheme id (for example `mudra`): that scheme only.
   - `@agency`: the default for agency schemes (PMEGP, CMEGP, the development corporations). For the pilot, set
     this only if the District Industries Centre or another agency takes part. Otherwise agency files wait as
     "unrouted" and the applicant is told the office is not on Saathi yet.

   Choose the **pilot district** for each route. A route without a district applies everywhere, so don't do that in
   the pilot.

   Saathi picks the most specific route, in this order:
   1. the scheme in this district
   2. the scheme anywhere
   3. the default in this district
   4. the default anywhere
4. **Unrouted files.** The page shows how many files are waiting with no desk. Adding a route sends them on at once.
   If the count goes up during the pilot, a route is missing.
5. **Check:** send a test file in the pilot district and see it on the officer's `/desk`.

For a federation, use `/federation`: an admin creates the federation and adds its staff, then federation staff
register helpers.

## 4. Live schemes: the two-person check

Saathi's scheme rules decide who is told they are eligible. A wrong rule misleads real people, so **one admin
writes a version and a different admin approves it**. The API refuses an approval by the same admin.

1. **Admin 1** loads the researched catalog as waiting versions. Nothing goes live from this step:
   ```bash
   docker compose -f docker-compose.prod.yml --profile tools run --rm migrate \
     node dist/scripts/seed-schemes.js admin1@yourorg.in
   ```
   Admin 1 can also write or edit a version at **`/admin/schemes`** and press *Submit*.
2. **Admin 2** opens **`/admin/schemes`**. For each waiting version, Admin 2:
   - opens every source link, including the official guideline or notification
   - checks each condition (age, amount, category, district, business type, documents) against that source
   - checks that the built-in test cases pass
   - presses **Approve**, or **Send back** with the reason
3. **Only approved versions are used.** A later change is a new version that goes through the same check.
4. Re-check every scheme's sources before the pilot starts, and whenever a scheme changes (budget time, new
   guidelines). Ask the branch to confirm the bank's own MUDRA criteria.

## 5. Measuring the pilot

Open **`/admin/reports`** → **Pilot: one district, one lender**. Choose the district and the partner branch. Tick
"Since the start" for the whole pilot, or untick it for one month.

| Number | Meaning |
| --- | --- |
| Started | applications started in the district |
| Sent | files that reached the partner branch |
| Completed | files with a decision (approved, loan given, subsidy, or rejected) |
| Funnel | how many reached each step: questions → scheme results → documents → review and yes → sent → decision |
| Dropped out at | stopped at a step and idle for 14+ days (or closed) |
| Still working | stopped at a step but active in the last 14 days |
| Following the money | average rounds of questions per file, files with no rounds, average and median days to decision |

**For the partner:** two CSV downloads. One is the files, one row per file: id, scheme, status, dates, rounds,
days. The other is the summary. They hold no names or phone numbers. Each download is logged. Send them over
the agreed channel, not to personal email.

**Weekly (pilot lead and admins):**
- Look at the drop-out table. Which step loses people?
- Read 5 stuck files on the desk.
- Check the unrouted count.
- Read the alerts.

Write what you learn in `docs/notes/pilot-week-N.md`.

## 6. Support

- **People** get help from their helper or the federation first. Then the support phone or WhatsApp number on the
  Saathi home page (**set one up**). Then the grievance officer.
- **Common questions:**
  - "No code came": check the SMS alert and the DLT template status. People can try again after a short wait.
  - "My file is stuck": open it on the desk and see whose turn it is.
  - "Delete my data": they can do it themselves on the home page ("Delete my data"). If they can't, the grievance officer
    confirms who they are by phone, then an admin helps. Never delete for someone without checking.
  - "Wrong scheme result": take a screenshot and report it to the admins. The scheme may need a new version.
- **Officers** report problems to the on-call engineer (a shared group chat, plus a phone for urgent cases).
- **Grievances:** log each one with the date, the person (only what's needed), the issue, the answer and the date
  closed. Answer within 7 days (the law allows 90).

## 7. Incidents

**Severity**
- **S1:** a data leak or suspected breach, or the app down for everyone. Respond in 15 minutes, any time.
- **S2:** sign-in, SMS or sending files broken, or wrong eligibility shown. Respond within 2 working hours.
- **S3:** anything else.

**Every incident**
1. The on-call engineer acknowledges the alert and posts in the incident channel: what is broken and since when.
2. Stop the harm first. Options:
   - roll back to the previous images
   - turn off a feature with its setting (`AGENT_JOBS=off`, `AGENT_MODE=scripted`, `DOCUMENT_READER=none`)
   - take the site offline (`docker compose stop web`) if data is leaking
3. Fix, deploy, and check `/api/health` and the alert.
4. Write a short note in `docs/notes/incidents/`: what happened, when, who was affected, the fix, and what stops it
   happening again.

**Personal data breach.** DPDP Rule 7: anything that exposes, changes or loses personal data, including by
mistake.
1. **Contain it.** Revoke the exposed keys or passwords and sessions, and close the hole. Keep the logs. Don't
   delete evidence.
2. **Tell the pilot lead and grievance officer at once.** Write down the time you found out. The 72-hour clock
   starts then.
3. **Tell the Data Protection Board without delay.** Give a first report: what happened, when, how many people,
   which data.
4. **Tell each affected person without delay**, in their language, by SMS or a call. Say:
   - what happened
   - what data was involved
   - what it could mean for them
   - what you did about it
   - what they can do
   - who to contact
5. **Within 72 hours**, send the Board the detailed report: the facts, the cause, what was done, the people told, and
   the steps to stop it happening again.
6. **Tell the partner lender** as the agreement says. If loan data is involved, they may have their own RBI
   reporting. If systems were attacked, CERT-In needs a report within 6 hours.
7. Rotate the keys involved. If `DOCUMENT_KEY` may have leaked, re-encrypting all files needs a script, which is
   not built.

**Restore after a database loss.** Follow `docs/PRODUCTION.md`, section 6. Then re-run any "Delete my data" requests
made after the backup was taken: check the history log for `data.deleted` events after that time, and erase those
people again.

## 8. Security review (Phase 8)

All of the code below was checked and fixed with tests (`apps/api/test/pilot-security.e2e-spec.ts` plus unit tests).

**Fixed**

| Severity | Problem | Fix |
| --- | --- | --- |
| High | A federation could take over another federation's helper by registering the same phone | 409 `helper-registered-elsewhere`; only admins can move a helper |
| High | A crafted CSV statement could hang the server (slow regular expressions, huge cells, endless rows) | Safer patterns; cells capped at 500 characters, files at 20,000 rows |
| Medium | A federation could turn a person's applicant account into a helper | 409 `already-registered` |
| Medium | Bank officers could start applications (and send one to their own desk) | Only applicants can start one (403) |
| Medium | A helper could change the person's repayment-tracking consent | Only the person can (403 `applicant-only`) |
| Medium | The code to approve sending a file could go to any phone | It goes only to the applicant's (or group leader's) own phone |
| Medium | Two requests at once could overwrite a lender's decision with "waiting" | The status change checks the current status first |
| Medium | A loan or subsidy could be recorded with a date before the file arrived | 400 `date-before-received` / `date-before-approval` |
| Medium | Bank statements and passbook photos were stored unencrypted in the database | Encrypted with `DOCUMENT_KEY` (older rows still readable) |
| Medium | An Aadhaar number typed into the chat was stored in full | Cut to the last 4 digits before saving |
| Medium | Sign-in codes and SMS could be left on "log" in production | The API refuses to start; production settings are checked at start-up |
| Low–Med | Sending a file twice at once could send it twice; a failed send left it marked sent | Sent once only; reset on failure |
| Low–Med | A helper could change a group's federation or members | Leader only |
| Low–Med | A group member's consent code could go to the leader's own phone | Refused (400 `member-phone-is-yours`) |
| Low | Officers saw every applicant's full phone number | Masked; "Show full number" is logged |
| Low | The public score-method page recomputed everything on each request | Cached for 10 minutes |
| Low | Two "run the agent now" requests could overlap | The second gets 409 |
| Low | Route and round-number races on the desk | Locked or checked updates |
| Low | Document downloads for officers could be cached or run as a page | `no-store` and a sandbox policy |
| Low | Scheme links could be `javascript:` addresses | Only http(s) links are accepted |
| Low | PDF signature check accepted non-hex data | Hex only |
| Low | Rate limits counted the proxy instead of the person | `TRUST_PROXY_HOPS` setting; Caddy sets the real address |
| Medium | Document photos kept the full Aadhaar number | The phone covers the first 8 digits before sending (black boxes painted into a new JPEG). The API refuses an Aadhaar photo without that step (400 `aadhaar-mask-required`) and an Aadhaar PDF (it can't be covered). With the reader on, a photo where the whole number still shows is not kept. |
| Medium | A crafted PDF could use the API's memory or time | PDFs are read in a worker thread: 384 MB, 30 seconds, 2 at a time. Over a limit, the file is "unreadable" and the API is unharmed. |
| Medium | The AI reader's name check was loose ("Ramesh" matched "Rajesh") | Names are compared by sound, never "one letter off"; each initial stands for one word; a surname alone isn't a match |
| Medium | If the document reader failed, the check passed ("fails open") | Fails closed: "We could not check this document just now. Try again." |
| Medium | The document reader always failed: Claude Opus 5.5 refuses a forced tool call (400) | Structured JSON output instead |
| Medium | A leader could use one phone for every member's consent code | One phone, one member, in all groups (keyed hash, unique). Not the leader's or a helper's phone. The file shows each phone's last 4 digits for the officer. |

**Still open** (none blocks the pilot except where marked)

| Severity | Problem | Plan |
| --- | --- | --- |
| Medium | With the reader off, Saathi can't see whether an Aadhaar photo was really covered: someone calling the API directly could send `masked=true` on an uncovered photo | The phone always covers it. The officer checks the copy. Turn the reader on (with a DPA) to check every photo. |
| Medium | A server started without `NODE_ENV=production` would allow `OTP_DELIVERY=log` | The Docker images always set production. Don't run the API outside the images. |
| Medium | A leader can still use one friend's phone for one member's consent code | One phone, one member now limits it. Officers confirm each member in person, using the last 4 digits in the file. |
| Low | A helper can see that a pending link exists for a phone number | Same answer for all numbers |
| Low | Outside production, a weak fallback document key is used if `DOCUMENT_KEY` is missing | Production refuses to start without it |
| Low | Other people's names (members, helpers) can appear in stored reasons | Covered by their consent; keep |
| Low | The PDF check looks at the first 1 KB only | Full parse already follows; fine |
| Low | Some history-log rows are written just after the change, not in the same transaction | Rare gaps in the log if the server dies mid-request |
| Low | The parsed transactions (JSON) are not encrypted in the database | They rely on the encrypted database disk; encrypt them later |
| Low | The web pages' security policy allows inline scripts (Next.js needs it) | Use nonces when Next.js supports them simply |
| Low | `pnpm audit`: 24 advisories (8 rated high), all in development tools of the API (undici and tmp through `@nestjs/mau`, minimatch through `@nestjs/cli`); none is in the images. Production dependencies are clean (`pnpm audit --prod`). | Update the tools when fixed versions come out |

## 9. After the pilot: what to fix

1. Whatever the drop-out table shows. Expect documents and statements to be the hardest steps.
2. The retention job and group hand-over, once the decisions are made (`docs/DATA_PROTECTION.md`, 4.2–4.4).
3. Reconsider the AI reader once Anthropic's DPA is signed (Aadhaar photos are now covered before they leave the phone).
4. Members giving their own yes on their own phone (a link by SMS), once SMS is set up.
5. Re-encryption tooling for `DOCUMENT_KEY` rotation.
6. Reports read from the database in parts, not all at once. They are fine for a pilot, slow at state scale.
7. From the product plan's "After the pilot": WhatsApp, Account Aggregator, direct submission to JanSamarth/PMEGP,
   more districts.

## 10. Needs you

None of these were done, because each needs your account, money or a real service:

- **Cloud account** (AWS Mumbai recommended): create it, set up billing, then follow `docs/PRODUCTION.md`,
  section 4.
- **Deploy**, **DNS** for the site name, and the first `docker compose build` (not yet run with Docker).
- **SMS provider:** choose one, register on DLT (entity, sender id, templates), then build `ProviderSmsSender` and
  the sms branch of `PhoneCodeService`. **This blocks the launch.**
- **NestJS Observe:** run `npx @nestjs/observe link`, copy the two keys to the server, and set up the alerts in
  `docs/PRODUCTION.md`, section 7.
- **Backup key:** create the GPG key pair offline, then the S3 bucket and the cron job.
- **Legal:** a lawyer's review, LSP status, the partner agreement, processor contracts (and an Anthropic DPA
  before any `claude` mode).
- **People:** a grievance officer and `GRIEVANCE_EMAIL`, a support phone, two admins, and the on-call rota.
- **Language:** native review of the Kannada and Hindi notice texts.
