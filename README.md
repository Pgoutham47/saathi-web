# Saathi (web)

Helps small businesses find the schemes they qualify for, prove their income and get a complete loan application to the bank.

| Part | Folder | Built with | Runs on |
|---|---|---|---|
| Frontend | `apps/web` | Next.js 16, React 19, TypeScript, Tailwind CSS | http://localhost:3100 |
| Backend | `apps/api` | NestJS 12, TypeScript, Drizzle ORM | http://localhost:4000 |
| Database | — | PostgreSQL 17 | `saathi_web` on localhost:5432 |

## Run it

Needs Node 22 or later, pnpm and a running PostgreSQL.

```bash
createdb saathi_web
createdb saathi_web_test
cp apps/api/.env.example apps/api/.env      # then set DATABASE_URL, TEST_DATABASE_URL and OTP_SECRET
cp apps/web/.env.example apps/web/.env.local
pnpm install
pnpm --filter api db:migrate
pnpm dev
```

Open http://localhost:3100. The browser only talks to the web app; it passes `/api/...` on to the API, so the sign-in cookie stays on one site.

**Sign-in codes in development:** with `OTP_DELIVERY=log` no SMS is sent. The code is shown on the screen (yellow box) and in the API log. This mode refuses to start in production.

**Staff accounts** (lender, agency, federation, admin) can't sign up; create them:

```bash
pnpm --filter api staff:create officer@bank.test lender "Test Officer"   # asks for the password
```

Local test account made while building phase 0 (local database only): `officer@canara.test`, password `a long test password`.

Local test admins made while building phase 1 (local database only):
- `writer@saathi.test`, password `rules writer test password` (wrote the first scheme rules)
- `checker@saathi.test`, password `rules checker test password` (the second person who checks them)

Local demo set-up added on 8 Dec 2026 (local database only), so every side can be tried:
- `officer@canara.test` (above) now works at "Canara Bank, Kolar branch" (`canara-kolar`).
- `agency@kolar-dic.test`, password `agency test password`, works at "District Industries Centre, Kolar" (`dic-kolar`).
- `federation@kolar-shg.test`, password `federation test password`, runs "Kolar SHG Federation" (`kolar-shg-federation`).
- Routes, for any district: bank-routed schemes and the plain bank loan go to `canara-kolar`, agency schemes to `dic-kolar`.
- Test applicant `98765 00077` ("Lakshmi Demo", a Kolar tailor): MUDRA chosen, documents added, approved and sent to `canara-kolar`. Sign in with the code shown on screen.

**The applicant's path** is six steps in order (`apps/web/src/lib/journey.ts`): answer questions → choose → prove income → documents → check and approve → send.
The applicant screens look like a phone app (`apps/web/src/components/app-shell.tsx`): a top bar with a back arrow and "Step n of 6",
Home / Ask Saathi / Me tabs at the bottom, and the screen's one main button fixed just above the tabs. Home shows only the next step and Continue;
the other steps and the score fold away. Each scheme and each document gets its own screen. Settings, history and privacy are on the Me tab.
A later step stays locked until the earlier ones are done, and once the file is sent nothing can change (the API also refuses a new choice).
It can be added to a phone's home screen (`app/manifest.ts`).
Three API-only test applicants made on 8 Dec 2026 to check the business-based questions: `98765 00111` (tailor, said "Not sure" to the
family-trade question), `98765 00112` (vegetable cart) and `98765 00113` (new pickle unit), all three through the API; and `98765 00114` (tailor, in the browser, "Not sure" to the two
government-loan questions, so Vishwakarma is a "maybe"); and `98765 00115` (the same tailor in Kannada, "ಖಚಿತವಿಲ್ಲ" to the family-trade question); and `98765 00116` (the same tailor in Hindi, "पक्का नहीं पता" to the
family-trade question and a typed "पता नहीं" to the government-loan one; "हाँ" to the family trade was then given on the results
screen, so one question is still open).
Each finished the interview only.
Second test applicant `98765 00088` ("Meena Demo"): MUDRA chosen, no income or documents yet.
Third test applicant `98765 00066` ("Kavya Demo", a new tailoring unit in rural Kolar): PMEGP chosen, sent to `dic-kolar`, then on the agency
desk approved, subsidy ₹1,25,000 approved and released. Its documents are labelled "TEST DOCUMENT - NOT REAL" and were added with automatic
reading off.
Test helper `98765 00099` ("Ravi Test Helper", cyber café), registered by the Kolar SHG Federation; no people yet. Sign in with the code shown on screen.

**Helpers and federations get the same phone-app frame**, with their own tabs: a helper has People / Me (adding a person is its own screen,
`/helper/add`); a federation has Groups / Helpers / Me and goes straight there after signing in. A helper or federation opening a group keeps
their own tabs.

**Lender, agency and admin screens are laid out like the applicant's desktop app** (`apps/web/src/components/staff-shell.tsx`): a white side
menu with Saathi, the role's sections (a lender or agency has Your desk, with a count of files waiting, and All files), on a file screen that
file's parts, and at the bottom who is signed in, language and sign out; then wide content. On a phone the side menu
becomes a top bar. Lenders and agencies open on their desk (`/desk`), built like the applicant's Home: a hello, one big
green card with the file to open next (oldest first; a file open a week is marked yellow, two weeks red), the rest of their
files under "Up next", then links to the files with applicants, the finished ones and all files. All files (`/desk/files`) lists
every file with chips (All, Needs you, Waiting for reply, Nothing to do; `?show=waiting` or `?show=done` opens one) and a search box.
The branch figures sit in a side card on the desk (below on smaller screens). One file is built the same way: the applicant at the top, a green "What to do now" card (approve, ask for
something or reject; then record the loan or subsidy), four figures at a glance (amount asked, safe loan amount, money received a
month, documents). The file's other parts (requests, income, score, documents, guarantee, the whole application, steps) are listed
under "This file" in the side menu and open one at a time, with a red dot on what needs a look; on a phone they are tabs. Away from the
green card, its buttons sit in a bar at the bottom. After each step a short note says what was done. An admin opens on an overview of banks & offices, scheme rules, reports and federations.

**Scheme rules:** load the researched schemes as versions waiting for a check, then sign in as a *different* admin at `/admin/schemes` to compare each rule with its source and approve it:

```bash
pnpm --filter api schemes:seed writer@saathi.test
```

**The questions follow the business** (`apps/api/src/interview/questions.ts`). Business questions come first. After that, a question is asked
only if everyone needs it (district, amount and the others the bank's file, the score and the reports use) or if a scheme that still fits
could turn on it. So a tailor is asked "did you learn this trade in your family?" right after the trade, and a street vendor isn't. A question
only a scheme needs has a "Not sure" button: it isn't asked again, and the scheme stays a "maybe" with that question on the results screen.
Fixed scheme rules choose the questions, not the AI.

**The AI agent:** without credentials the interview asks the questions the rules choose, in their fixed wording (scripted mode). For the Claude agent, sign in with `ant auth login` (or set `ANTHROPIC_API_KEY` in `apps/api/.env`) and set `AGENT_MODE=claude`: Claude words the same questions naturally and reads typed answers. Either way, fixed rules decide eligibility; the agent only talks.

## What phase 0 does

| Screen | Address |
|---|---|
| Choose language (Kannada, Hindi, English) | `/` |
| Sign in with mobile number and code | `/sign-in` |
| Privacy notice, agree or not now | `/notice` |
| Home: empty for now, history, change language, withdraw agreement, delete my data, sign out | `/home` |
| Staff sign in, staff placeholder page | `/staff` |

Every step goes into the history log (`audit_events`), which holds ids only, never phone numbers or names. "Delete my data" removes the phone number, email and name at once, withdraws agreement and signs out on every device.

## Lenders and agencies (phase 4)

When an applicant sends their approved file, it goes to a bank branch or a scheme office, picked by scheme and district.
An admin sets this up at `/desk/admin`: add the branch or office, add its officers (staff accounts with role `lender` or `agency`),
and add routes (a scheme, the plain bank loan, or the defaults "any bank-routed scheme" / "any agency scheme", in one district or any).
Files with no route wait as "unrouted" and move on when a route is added. Officers work at `/desk`; applicants follow each step on their home screen.
Contract for other phases: `docs/notes/phase4-contract.md`.

## The agent on its own (phase 5)

Every 15 minutes (`@nestjs/schedule`) the agent looks at each open application, keeps a to-do list (`agent_tasks`) and takes the next step: an SMS reminder after `AGENT_REMIND_AFTER_DAYS` (1), a follow-up after `AGENT_STUCK_AFTER_DAYS` (3) more, then an alert for a helper (`agent_alerts`, `GET /agent/alerts`). A file stuck with the bank gets a note on their desk first. After a rejection it suggests the next scheme that fits (`/apply/next-option`). Everything it can do is on an allow-list in `apps/api/src/agent-tasks/actions.ts`; it can't approve, send, decide or change eligibility.

SMS: `SMS_DELIVERY=log` (default) writes texts to the log and sends nothing; the `provider` driver is a stub that refuses. Texts go only to the applicant's own number, from fixed templates in their language, never at night (`SMS_QUIET_START_HOUR`/`SMS_QUIET_END_HOUR`, India time), at most `SMS_DAILY_CAP` (2) a day, never with numbers, amounts or links. `AGENT_JOBS=off` stops the scheduled runs; an admin can run one with `POST /agent/run`.

Voice in the interview uses the browser's own speech (read aloud, speak answers). Where a language has no voice, the screen says so and tapping and typing still work.

## Tests

```bash
pnpm --filter api test        # unit tests
pnpm --filter api test:e2e    # API against the real test database (migrated first)
```

GitHub Actions (`.github/workflows/ci.yml`) runs lint, build, unit tests, a check that migrations match the schema, and the end-to-end tests on PostgreSQL 17, on every push and pull request.

## Database changes

Tables are declared in `apps/api/src/db/schema.ts`. After changing it:

```bash
pnpm --filter api db:generate   # writes a migration to apps/api/drizzle
pnpm --filter api db:migrate    # applies it
```
