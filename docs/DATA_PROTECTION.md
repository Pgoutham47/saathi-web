# Data protection check (DPDP Act 2023 and DPDP Rules 2025)

A check of Saathi against India's data protection law before the pilot. It lists what is in place, what is still
missing, and the decisions only you or a lawyer can make. **This is an engineering check, not legal advice.** A
lawyer should read section 4 before real people use the app.

Saathi is the **Data Fiduciary**: it decides why and how data is used. Hosting, SMS, Anthropic (only if turned on)
and NestJS Observe are **Data Processors**, and each needs a contract (s.8(2)). The partner lender receives the
file the person chose to send, and has its own duties under RBI rules.

## 1. What is in place

### Notice (s.5, Rule 3)
- **A notice before anything is collected.** It is shown in English, Kannada and Hindi (`apps/api/src/consent/notice.ts`,
  version `2026-12-v6`). It lists each kind of data with its purpose, who sees it, how long it is kept, the person's
  rights and how to complain, including to the Data Protection Board. The grievance address comes from
  `GRIEVANCE_EMAIL`, and the API won't start in production without it.
- **New in v6 (Phase 8):**
  - only for people 18 or older
  - a "Where your data is kept" item: India, except Anthropic (USA) for the AI chat and document reading when
    they are on, and the browser maker for voice on some phones
  - what deleting removes, including the file at the bank or office and helper access
- **Every version is kept word for word** in `apps/api/notices/<version>.json`. A test fails if the notice text
  changes without a new version number, or if a version has no archived copy (`src/consent/notice.spec.ts`). *Gap
  fixed in Phase 8:* the earlier texts (v1–v5) were never kept, and the project has no commits. Those versions were
  used only in development, so for the pilot every consent record will point at v6 or later.

### Consent (s.6, Rule 3)
- **Consent records.** Each consent is a row (`consents`: person, notice version, language, time given, time
  withdrawn), and the history log records `consent.given`. Consent to a new version is asked for again before use.
- **How consent was given is recorded as proof** (new in Phase 8):
  - `own-device`: the person on their own signed-in phone
  - `helper-code`: through a helper, after the person read out a code sent to their own phone
  - `group-leader`: by a group's leader for the group
- **Separate yes for separate purposes:**
  - sending the file to a bank or office (a yes on the review page, tied to the exact file)
  - repayment tracking at 3, 6 and 12 months (its own yes, which can be withdrawn)
  - a helper acting for the person (a code to the person's phone, shown in their history, removable)
  - each group member's own yes to sharing (a code to her own phone; the phone number is not kept)
- **Withdrawal** is one tap. It stops further use, and the person is asked again before anything else happens.
  Withdrawal does not delete data (see 4.3).
- **Helpers can't decide for the person** (new in Phase 8). They can't give or change the repayment consent, and
  can't change a group's federation or members. Only the person or the group's leader can.

### Purpose limits and data minimisation (s.4, s.8(7))
- **Aadhaar: last 4 digits only.**
  - The number is never stored in full.
  - New in Phase 8: an Aadhaar number typed into the chat is cut to its last 4 digits before it is saved.
  - The document photo is covered on the phone: the person blacks out the first 8 digits before it is sent, and
    the boxes are painted into a new JPEG, so the digits are gone from the file. The API refuses an Aadhaar photo
    sent without that step, and Aadhaar PDFs (they can't be covered). With the reader on, a photo where the
    whole number still shows is not kept.
- **The readiness score** uses business and money facts only. Gender, category and district are used only in the
  monthly fairness totals, and groups under 10 are never shown.
- **Officers see a masked phone number** (`••••••1234`). The full number takes a click, and that click is written
  to the history log (new in Phase 8).
- **The history log holds what happened, not values:** no answers, amounts, numbers or text.
- **Pilot reports and CSV exports** contain counts, dates and file ids only, with no names or phone numbers.
  Every export is logged (`report.exported`).
- **Statements in the database** are now encrypted (AES-256-GCM, `DOCUMENT_KEY`), like document files on disk.

### Rights (s.11–14)
- **Access:** "My history" (`GET /me/history`) shows every step taken by the person or for them.
- **Correction:** the person can change their answers, name and language at any time before sending.
- **Erasure:** "Delete my data" (`DELETE /me`), at once. It:
  - withdraws consent
  - deletes documents and their files, applications, the chat, business answers, loans, and the application file
    (including the copy at the bank or office, its questions, decisions and repayment records)
  - ends every helper link, both ways (new in Phase 8)
  - removes the phone, email and name
  - signs out every device

  What stays: the bare account id, the consent records and a history log with no personal details, as proof.
- **Groups:** a leader can now **close a group** (new in Phase 8). This withdraws the group's consent, deletes its
  documents, application, members and records, erases the group account and ends helper links. Only the leader
  can do it.
- **Grievances:** the contact is in the notice. A process with response times is in `docs/PILOT_RUNBOOK.md`
  (Rule 14 needs a reply within 90 days; aim for 7).

### Security safeguards (s.8(5), Rule 6)
See the security section of `docs/PILOT_RUNBOOK.md`.
- Encryption: HTTPS, an encrypted database link and disks, document files and statements encrypted with
  `DOCUMENT_KEY`, and backups encrypted again to an offline key.
- Access: roles; officers see only their branch's files; federations see only their own helpers; helpers see only
  people who said yes. Every access by staff is logged.
- Rate limits on sign-in and codes; sessions in the database, revoked on deletion; CSRF protection; security headers.
- Logs and errors sent to monitoring are redacted (no phone numbers, codes or request bodies).
- Backups are tested (`deploy/backup/restore.sh`); see `docs/PRODUCTION.md`.

### Data inside India
- Hosting, database, document files and backups are all in Mumbai (`ap-south-1`). See `docs/PRODUCTION.md`.
- `AGENT_MODE=scripted` and `DOCUMENT_READER=none` keep everything in India. Production must set both on purpose,
  and the API won't start until it does.

## 2. Gaps still open

| # | Gap | Risk | What to do |
| --- | --- | --- | --- |
| G1 | **No end date for inactive accounts.** Data is kept "until you delete it". | Rule 8 sets fixed periods for some large platforms only; Saathi is not one. But s.8(7) still says erase once the purpose is served. | Decide a period (4.4). Then add a monthly job: warn by SMS 48 hours before (Rule 8 pattern), then erase. |
| G2 | **Withdrawal doesn't delete.** After withdrawal the data stays until the person deletes it. | s.6(6): stop using it and have processors stop. Keeping it is allowed only for a lawful reason. | Decide (4.3). The likely answer: erase after N days unless the person comes back. |
| G3 | ~~The document photo shows the full Aadhaar number.~~ **Fixed:** covered on the phone before sending. | Left: with the reader off, Saathi can't confirm the cover was done right (a person could miss a digit, or call the API directly). | The officer checks the copy. With a DPA, the reader checks every photo. |
| G4 | **No verification of age.** The notice says 18+ and the age question has a minimum of 18, but nobody checks. | s.9 requires verifiable parental consent for under-18s. A false age is the person's own statement, but you must not knowingly process a child's data. | Officers check age against ID at the bank anyway. Add an "is the date of birth on the ID under 18?" check in document reading. |
| G5 | **No breach procedure tested.** | Rule 7: tell each affected person and the Board without delay, with a detailed report within 72 hours. | The steps are in `docs/PILOT_RUNBOOK.md`. Rehearse them once before the pilot. |
| G6 | **Access logs keep IP addresses.** Caddy logs and Observe traces include IPs and user ids. | IP addresses are personal data. | The compose file caps container logs (a few days). Set Observe's retention as short as useful (for example 30 days), and say so in the notice at the next version. |
| G7 | **Member consent from another phone.** Now one phone, one member (in all groups), and never the leader's or a helper's phone. A leader could still use one friend's phone once. | The member's consent may not be real. | The file shows the last 4 digits of each member's phone: officers confirm members in person (they meet the group). Later: the member says yes from her own phone. |
| G8 | **Other people's names** (group members, helpers) appear in reasons and files. | Low; needed for the purpose. | Covered by each member's own yes. Keep it. |
| G9 | **Processor contracts** with hosting, SMS, Observe and Anthropic. | s.8(2): a valid contract with each processor. | Needs you (section 5). |
| G10 | **Kannada and Hindi notice texts** haven't been checked by native speakers. | The notice must be clear in the language chosen (s.5(3)). | Needs you. |

## 3. What "Delete my data" does, in detail

| Data | After "Delete my data" |
| --- | --- |
| Phone, email, name | removed from the account row (the row stays, with no personal details) |
| Business answers, age, gender, category, income, loans | deleted |
| Chat with Saathi | deleted |
| Documents and their files on disk | deleted (files removed from disk) |
| Statements and passbook photos | deleted |
| Application file, **including the copy at the bank or office** | deleted, with its questions, replies, decision, loan, subsidy and repayment records |
| Helper links (as the person helped, or as a helper) | ended (`removed`); nobody can act for or as the person |
| Groups the person **leads** | **not** deleted: see 4.2. A leader can close the group first. |
| Group membership in someone else's group | the member row (name and role) stays in that group, which belongs to its leader |
| Sessions | all signed out |
| Consent records, history log | kept, with no personal details, as proof that consent was given and data deleted |
| Backups | kept until they expire (14 days on the server, 90 days in S3). A restore must re-run past deletions: see the runbook. |
| SMS already sent; Observe traces | stay with the provider until their retention ends |

## 4. Decisions for you (and a lawyer)

1. **The bank's copy of the file.** Delete my data currently removes the file at the lender too, with the decision
   and repayment history. RBI rules (KYC Master Direction: keep records 5 years after the relationship ends; the
   Digital Lending Directions) may require the **lender** to keep its records. Options:
   - **(a) Keep it as now.** The lender keeps its own copy in its own systems, and Saathi's copy goes.
   - **(b) Keep the lender's view for N years with a stated legal reason.**
     It must be said in the notice and limited to the lender.

   **Recommendation: (a) for the pilot.** Agree with the partner that their loan file is their own record, and
   Saathi's desk is a channel, not their record system. Put this in the partner agreement.
2. **Groups a leader leads, when she deletes her data.** Now the group stays, without its leader's account.
   - **(a)** Ask her to close the group or hand it to another member first (needs a "hand over" step; not built).
   - **(b)** Close the group automatically.

   **Recommendation: (a)**, with (b) as the fallback after 30 days.
3. **After withdrawal.** How long to keep data after a person withdraws consent but doesn't delete it?
   **Recommendation:** 30 days, then erase. This gives time to come back, and only one SMS warning is needed.
4. **Inactive accounts.** After how long without use is the purpose over?
   **Recommendation:** 12 months without any step (and no open file at a lender), with an SMS 48 hours before
   erasing.
5. **Lending Service Provider (LSP) status.** Saathi sends files to a lender and records decisions. Under RBI's
   Digital Lending Directions, a service that sources borrowers for a lender may be its LSP. That brings duties
   (a grievance officer, data stored in India, disclosures in the Key Fact Statement). Get a lawyer's view
   before the partner agreement.
6. **Anthropic (data leaving India).** India's s.16 allows transfers except to countries the government blocks,
   and none are blocked yet. But:
   - the person must be told (v6 does this)
   - Anthropic must be under a processor contract, with no training on the data and the shortest retention it offers
   - Aadhaar images are covered on the phone before sending (G3), so only the last 4 digits can reach Anthropic

   **Recommendation for the pilot:** keep `AGENT_MODE=scripted` and `DOCUMENT_READER=none` until a DPA and
   zero-retention terms are signed.
7. **Voice through the browser.** On Chrome, speech goes to Google's servers. The notice says "the browser maker",
   and the microphone is used only when the person taps it. Decide whether that is enough, or whether voice stays
   off for the pilot.
8. **NestJS Observe.** Where does Observe store data, and for how long? Request bodies are not sent, but user ids,
   URLs and redacted logs are. If it's outside India, list it in the notice at the next version, or turn it off for
   the pilot and rely on server logs.
9. **Who is the grievance officer**, and which email and phone are published? `GRIEVANCE_EMAIL` must be a real
   mailbox that is read every working day.
10. **Wording about AI training.** The notice says Anthropic reads documents "to read it". Don't claim "never used
    for training" until the contract says so.
11. **Children.** The minimum is now 18. Decide if under-18 applicants (a few schemes allow 18+ only anyway) are
    simply refused. **Recommended**, since that avoids the parental-consent process entirely.

## 5. Needs you

- A lawyer's read of this file, the notice (v6) and the partner agreement, especially 4.1, 4.5 and 4.6.
- Processor contracts (DPAs): AWS (standard terms), the SMS provider, NestJS Observe, and Anthropic before any
  `claude` mode.
- A named grievance officer, with `GRIEVANCE_EMAIL` and a phone number.
- Native speakers to check the Kannada and Hindi notice texts. A new notice version is needed if they change
  anything.
- Decide 4.1–4.4. Then the retention job (G1, G2) and the group hand-over (4.2) can be built, which is about two
  days of work.
