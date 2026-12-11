# Saathi: build phases

Status: **approved on 7 December 2026**.

Builds the approved [product plan](PRODUCT_PLAN.md) in order. Each phase ends with something that **works end to end and can be shown**, with tests. We don't start a phase until the one before it is done.

**The agent grows with the product.** From phase 1 the applicant talks to the agent; each phase gives it new tools. Phase 5 makes it act on its own (follow-ups, reminders, unsticking files).

**Field work runs alongside, from day one.** The six field questions (plan section 15) are asked of owners, SHGs, agents and branch managers in Karnataka while we build, and what we learn can change the next phase.

---

## Phase 0 — Foundations

**Goal:** a safe base everything else sits on.

- Project set up: Next.js web, NestJS API, PostgreSQL (done).
- Login with phone OTP for applicants; email login for lender and agency staff; roles (applicant, helper, lender, agency, federation, admin).
- Kannada, Hindi and English throughout; mobile-first design that works on cheap phones and slow networks.
- Consent records: the itemised plain-language notice, agree / withdraw, delete my data.
- History log: every important action recorded (who, what, when).
- Automatic tests on every change; a test server in India.

**Done when:** an applicant can sign in, read the notice in their language, agree, see an empty home screen, and delete their data. Every step is in the history log.

## Phase 1 — Applicant profile and scheme matching

**Goal:** an applicant learns which schemes they can get, and why.

- The agent asks the business questions in conversation (text first; voice in phase 5), including the two field questions and existing loans.
- Scheme catalog in the database: the common rule format, sources, last-checked date, application windows.
- Admin screens to add and edit schemes; a rule goes live only after a second person checks it.
- Rules engine: met / not met / unknown → eligible / maybe / not eligible, with ranking.
- **First schemes:** MUDRA, PMEGP, Stand-Up India, PM SVANidhi, PM Vishwakarma, CMEGP, Udyogini. The rest of the launch catalog is added in phase 6. Each has test cases.
- Results screen with reasons and official sources; choose a scheme or the plain bank loan.
- Moneylender cost comparison.

**Done when:** a tailor in Kolar answers the questions in Kannada, sees MUDRA "eligible", PMEGP "not eligible: only for new units", and Vishwakarma "maybe" with the one question that settles it, each with its official source.

## Phase 2 — Proof of income you can trust

**Goal:** turn UPI and bank history into an income summary a lender can rely on.

- Upload a bank statement (CSV and PDF). Start with the banks most used in Karnataka (to be confirmed in the field), then add more.
- Checks: balances add up, bank's digital signature, name and account match, recent and long enough.
- Real-business checks: number of different payers, money going round, sudden jump, non-income removed.
- UPI app statement upload and the cross-check against the bank statement.
- Photos of SHG books, dairy slips and bills as supporting proof.
- Income summary with trust level; safe instalment and safe loan amount.

**Done when:** a real e-statement (from a test account) gives the right monthly income, weakest month and trust level; an edited copy of the same statement is caught; a statement with money going round is flagged.

## Phase 3 — Documents and the application

**Goal:** a complete application the applicant approves.

- Document checklist for the chosen path; photo capture; reading and checking on the phone; Aadhaar number hidden except the last 4 digits.
- Help with Udyam registration.
- The application file: everything in one place, in the form the scheme or lender needs.
- Review screen, read aloud; approve or change. Nothing can be sent without approval.
- Steps for applying on JanSamarth or the PMEGP portal with the same details.

**Done when:** the Kolar tailor uploads her documents, a wrong document is rejected with a clear reason, she reviews the full MUDRA application in Kannada and approves it.

## Phase 4 — Lender and agency side

**Goal:** the application reaches a person who can decide, and the loop closes.

- Lender dashboard: incoming files, the full file with income trust level and guarantee note, ask for a missing item, record the decision, record loan given.
- Agency dashboard (District Industries Centre, KVIB, corporations): the same for scheme applications, plus subsidy approved and released.
- Requests from the lender or agency reach the applicant; replies go back.
- Status tracking for the applicant.
- "Following the money" figures: rounds of back-and-forth and days per file.
- Repayment outcome recording at 3, 6 and 12 months (with consent).

**Done when:** a test branch officer receives the tailor's file, asks for one more document, gets it, approves the loan, and the tailor sees each step. The dashboard shows 1 round and the days taken.

## Phase 5 — The agent works on its own

**Goal:** files stop stalling.

- The agent keeps a to-do list per application and works through it.
- Reminders by SMS (WhatsApp comes later) when something is missing or a window opens.
- Detects stuck files (no reply from the applicant or the lender for N days) and follows up; if still stuck, alerts the helper or federation.
- Explains a rejection simply and offers the next option.
- Voice: speak answers and hear questions in Kannada, Hindi and English.
- Safety checks: the agent can't send, share or decide anything outside its rules (tested).

**Done when:** an application left with a missing document gets a reminder, then a follow-up, then a helper alert, all automatic; a rejected applicant is offered another scheme that fits.

## Phase 6 — Groups, helpers and the full Karnataka catalog

**Goal:** reach the people who can't do it alone, and cover every Karnataka scheme.

- SHGs and group enterprises as applicants (members, leader, resolution, group records).
- Helper accounts: apply on someone's behalf, with that person's consent.
- SHG federation view: all member groups, stuck ones first.
- Rest of the launch catalog: Karnataka corporations (Ambedkar, Valmiki, Devaraj Urs, Minorities), Swavalambi Sarathi, Prerana, Stree Shakti, Industrial Policy incentives, PMFME, SHG bank linkage, national corporations.

**Done when:** an SHG leader applies for a group loan for her SHG; a helper at a cyber café completes an application for a vendor; the federation sees both.

## Phase 7 — Readiness score, fairness and reports

**Goal:** the risk view meets the problem statement's bar.

- Readiness score with fixed, published weights, plain reasons, labelled "not yet calibrated".
- Check that no input stands in for gender, caste or region.
- Monthly fairness report by gender and region; calibration report once outcomes exist.
- Public page explaining the score.
- Reports: files started and finished, where people drop out, savings per file.

**Done when:** every file shows a score with reasons; the fairness report runs on the test data; the public page is live.

## Phase 8 — Pilot

**Goal:** real use in one Karnataka district with one partner lender.

- Security review and fixes; data protection check (notices, consent records, retention, deletion).
- Production server in India; backups; monitoring.
- Pilot with real owners, SHGs and one branch; measure files completed, drop-outs, rounds and days per file.
- Fix what the pilot shows.

**Done when:** real applications go from start to a lender's decision in the pilot district, and we have the first real "Following the money" numbers.

---

## After the pilot

WhatsApp (same agent and backend) · Account Aggregator through a licensed partner · direct submission into JanSamarth / PMEGP · charging lenders (once the RBI question is settled) · more states and languages.
