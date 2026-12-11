# Saathi: where we are (11 Dec 2026)

A short catch-up for anyone joining. Read this first, then `README.md` to run it.

## 1. What Saathi is

- **Problem:** Tech4Bharat 2026, problem 3.2 (Agentic AI track): "Viable small businesses cannot reach formal credit or the schemes meant for them."
- Small business owners (tailors, vendors, dairy units, women's self-help groups) miss most of the schemes they qualify for.
- They are paid by UPI but have no tax returns, so banks don't trust their income.
- A loan needs 15–20 documents and weeks of running around. Agents take 10–15%, and moneylenders charge 24–36% a year.
- **Saathi:** a free helper that stays with one owner from start to finish:
  - finds the right scheme or bank loan,
  - proves income from bank and UPI statements,
  - gets the documents ready and checked,
  - follows up until the bank or scheme office decides.
- **The owner never pays.** Nothing is sent without the owner's yes, and the bank makes the decision.
- **Launch state:** Karnataka. Languages: Kannada, Hindi, English.

## 2. History

**Before 7 Dec:** a WhatsApp-first version existed in `geethatigulla/saathi`. On 7 Dec we fixed some bugs there and pushed them. Then we decided to **start again, web first** (WhatsApp later), and to build it properly from scratch. The old local `repo/` folder was later deleted. That code is still on GitHub.

**7 Dec: plan and build**
- Picked the stack: Next.js (web), NestJS (API), PostgreSQL.
- Wrote and approved the product plan: [`docs/PRODUCT_PLAN.md`](docs/PRODUCT_PLAN.md).
- Wrote and approved 9 build phases: [`docs/BUILD_PHASES.md`](docs/BUILD_PHASES.md).
- Built every phase, 0 to 8, several of them in parallel sessions.

| Phase | What it gives | Status |
|---|---|---|
| 0 Foundations | Phone OTP login, staff login, 6 roles, 3 languages, consent notice, delete my data, audit log | Built |
| 1 Schemes | Chat interview, scheme catalog, rules engine (eligible / maybe / not), reasons with official sources, moneylender cost comparison | Built |
| 2 Proof of income | Upload bank/UPI statements; checks signatures, balances and tampering; income summary with a trust level and a safe loan amount | Built |
| 3 Documents | Document checklist, photo upload and checks, Aadhaar last 4 digits only, Udyam help, review and approve the full file | Built |
| 4 Lender and agency | Files routed to a bank branch or scheme office; they ask for items, approve or reject; applicant sees a timeline | Built |
| 5 Agent on its own | To-do list per application, SMS reminders (log only), stuck-file follow-ups, next option after a rejection, voice in the chat | Built |
| 6 Groups and catalog | SHGs as applicants, helpers (with the owner's consent), federation view, 28 central + Karnataka schemes | Built |
| 7 Score and fairness | Readiness score with published weights, no gender/caste/region inputs, monthly fairness report, public `/score` page, admin reports | Built |
| 8 Pilot prep | Security fixes, Docker and production setup, backups, runbook and data protection docs | Built in code. Not deployed. |

**8 Dec: trying it and fixing the experience**
- The applicant side now looks like a phone app: bottom tabs, "Step n of 6", one main button, one screen per scheme and per document. It can be installed on a phone.
- Interview questions now change with the type of business.
- Chat replies stream, so they feel faster.
- New UI across the app, with designed dropdowns, date pickers and so on instead of the browser's own.
- Landing page at `/`, in 3 languages.
- On a laptop, the staff, helper and federation screens are proper desktop dashboards. The lender desk has a sidebar and was redesigned.
- Admin: a simple form to write scheme rules (a second admin must approve before a rule goes live), and a button to delete drafts.

**9 Dec: real statements, then a pause to rethink**
- Real Canara e-passbook and PhonePe app statements were being turned down. Fixed: both now read correctly.
- Wrote an intro email to our assigned Tech4Bharat mentor.
- **We paused building** to question the idea itself (see section 4).
- Made a field interview questionnaire: `../field-work/Saathi_Field_Questions.pdf`. It is outside this repo.

**11 Dec:** pushed everything to this private repo (first commit) and invited Geetha as a collaborator.

## 3. What runs today

- Web on `localhost:3100`, API on `localhost:4000`, PostgreSQL. Setup steps are in `README.md`.
- Test logins for every role are in `README.md`. Sign-in codes show on screen in development, so no SMS is needed.
- **Where AI is used:** Claude is used in only 2 places, the interview chat and the document photo reader. Both can be switched off (`AGENT_MODE=scripted`, `DOCUMENT_READER=none`), and then no AI is used at all.
- Scheme eligibility, income analysis and the score are plain rules, not AI.
- **Tests (on our machine):** 377 API unit tests and 64 end-to-end tests. Type check and lint also run.

## 4. The rethink (9 Dec onwards)

**Why:** are we solving problem 3.2, or just adding another middleman?

**What we agreed so far**
1. **Replace the costly agent, don't become one.** Free for owners, always.
2. **Don't rebuild JanSamarth** (the government's loan portal). It has bank links, government data access and the subsidy flow, which we can't get. Instead, fix its gaps: Kannada and voice, Karnataka schemes, income proof without tax papers, document checks, follow-up, and help after a rejection. Then hand owners into it ready.
3. **No real bank or government logins yet.** Banks and scheme offices won't use our screens without a partnership. Use a **demo bank** for now (no real bank names) and partner with real banks later.
4. **No direct government data.** Owners share their own documents. DigiLocker and Account Aggregator come later.
5. **Main user is the helper:** an SHG leader, bank mitra or cyber café operator does the work. The owner gives consent, sees everything, approves before sending, and gets updates. Saathi tells the owner "this is free" and lets them report a helper who asks for money. Owners can still use it alone.
6. **Real agentic AI, not single AI calls.** We agreed on a team of 4 agents working on one application, in this order:
   - **Income detective:** turns messy proof (UPI, notebook photos, milk slips) into a checked income story.
   - **Moneylender escape:** plans how a cheap loan can pay off costly loans, and shows the saving.
   - **Mock bank manager:** reviews the file like a strict bank manager and sends it back until it's strong.
   - **Never give up:** after a rejection, finds the next scheme or lender and tries again.
   - Later: a voice call agent (how owners talk to the team), a rule watcher (small background helper) and a group coordinator.
7. **Business model.** The owner never pays.
   - Main income: a flat fee per loan from banks/NBFCs (assumed ₹800).
   - Second: state scheme offices pay per complete application.
   - Later: per-helper fees from SHG federations and cooperative banks; grants for the pilot.
   - ₹200 of each fee goes to the helper, so they don't charge owners.
   - Bank income needs an RBI Lending Service Provider (LSP) agreement with each lender.
8. **Market (rough estimates):** TAM about ₹3,600 cr/yr (about 4.5 crore loans). SAM, Karnataka only: about ₹230 cr. SOM, 1% of Karnataka: about ₹2.3 cr/yr.

**None of these changes are in the code yet.** The code still has the Phase 0–8 build described above.

## 5. Where we are right now

- **Building is paused.** We are doing field work, not writing code.
- **Field work in Hyderabad:** interviews with owners, helpers, loan agents, bank officers and a District Industries Centre, using the questions PDF.
- **After the field work:**
  1. Telangana or Karnataka as the first state.
  2. Check the fee (₹800) and the helper share (₹200) against what people told us.
  3. Go-to-market, risks and roadmap.
  4. Write **one final planning document**.
  5. Then change the code to match: demo bank, helper-first screens, the 4-agent team, and the hand-off to JanSamarth.

## 6. Known open issues

- **CI is failing on GitHub:** in the API unit tests, one test worker crashed (374 of 377 tests passed). All 377 passed on our machine on 9 Dec. Not looked into yet.
- Kotak and Bank of India statements may still be turned down (we didn't have a sample file to check).
- Kannada and Hindi text needs a check by a native speaker.
- There is no real SMS provider. Codes and reminders only go to the log.
- Document photos can show the full Aadhaar number to the AI reader. Keep `DOCUMENT_READER=none` until photos are masked.
- Uploaded PDFs are read with no memory or time limit.
- Nothing is deployed. Production setup is in [`docs/PRODUCTION.md`](docs/PRODUCTION.md) and [`docs/PILOT_RUNBOOK.md`](docs/PILOT_RUNBOOK.md).

## 7. Where things are

| Path | What |
|---|---|
| `apps/web` | Next.js frontend (applicant app, landing page, staff desks) |
| `apps/api` | NestJS API (one folder per area: `interview`, `schemes`, `income`, `documents`, `lending`, `agent-tasks`, `groups`, `helpers`, `federation`, `readiness`, `fairness` and so on) |
| `docs/PRODUCT_PLAN.md` | The approved product plan (from before the rethink) |
| `docs/BUILD_PHASES.md` | The 9 phases and their "done when" checks |
| `docs/PILOT_RUNBOOK.md`, `docs/PRODUCTION.md`, `docs/DATA_PROTECTION.md` | Pilot, deployment and privacy |
| `docs/notes/` | Hand-over notes between the phase builds |
| `deploy/` | Docker, compose and Caddy files for production |
