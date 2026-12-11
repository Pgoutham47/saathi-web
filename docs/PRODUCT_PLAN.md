# Saathi: what we will build

Status: **approved on 7 December 2026**. Covers both government schemes and plain bank loans. Web first; WhatsApp later. Launch state: **Karnataka**.

## 1. The problem

Small business owners who could repay a loan don't get bank loans or government schemes. They don't know which schemes they qualify for (they miss 70–80% of them), they can't prove their income (they are paid by UPI but have no tax returns or audited accounts), and a loan needs 15–20 documents and months of follow-up. Files stall, owners drop out halfway, agents take 10–15%, and many end up with moneylenders at 24–36% a year. Expensive borrowing eats their margins and growth gets postponed season after season. Lenders lose time on every incomplete file.

## 2. Two ways to a loan

- **Bank loan:** the money. A lender (bank, NBFC, small finance bank, cooperative bank) lends from its own products (business loan, overdraft, working-capital loan) under its own rules.
- **Government scheme:** extra help from the government for certain people: a subsidy, lower interest, a guarantee or a special loan category. Most schemes ride on a loan: the lender gives the money and the government adds the benefit.

So Saathi has two paths, and every applicant gets one of them:

1. **Scheme path:** the applicant qualifies for a scheme, so we prepare the scheme application, which goes through a lender (or straight to a scheme agency, such as a Karnataka corporation that lends directly).
2. **Plain bank-loan path:** no scheme fits (or the applicant doesn't want one), so we prepare a normal business-loan file for a lender.

Both paths share the same income proof, documents, safe loan amount, agent follow-up and lender dashboard. Only the rules, the form and where it goes differ.

## 3. Who uses it

| User | What they need |
|---|---|
| **Owner** | Find schemes, prove income, finish the application, in Kannada, Hindi or English, by voice or text, on a cheap phone. |
| **SHG or group enterprise** | Apply as a group: members, a group leader, the group's resolution and records (see 5.1). |
| **Helper** (SHG leader, bank correspondent, bank mitra, cyber café) | Do all of the above on the applicant's behalf, with the applicant's consent. |
| **SHG federation** | See and help all its member groups' applications, and spot the stuck ones. |
| **Lender officer** (bank, NBFC, small finance bank, cooperative bank) | A complete, checked file to say yes or no to quickly. |
| **Scheme agency officer** (District Industries Centre, KVIB, Karnataka development corporations) | Receive the scheme applications sent to them, ask for what's missing, record decisions and subsidy release. |
| **Admin** (our team) | Keep scheme rules and sources correct and current. |

## 4. The centre of the product: an AI agent per application

The agent is given one goal: **get this application complete, sent and decided, with the applicant's approval at every important step.** It works like a case worker: it looks at where the application stands, decides the next step, does it, checks the result, and follows up until it is done or stuck. When stuck, it asks a person (the applicant, the helper or the federation).

**What it does on its own:** asks only the missing questions; runs the scheme rules and explains the result; asks for the proof of income this applicant is most likely to have; reads statements and documents and says exactly what to fix; keeps a to-do list and reminds; helps with Udyam registration; prepares the application; relays the lender's or agency's questions; follows up when nobody replies; explains a rejection and suggests the next option.

**Its tools:** ask the applicant · check eligibility (fixed rules) · read a statement and build the income summary · read and check a document · work out a safe loan amount and the cost of existing loans · fill in the application · send a reminder · send the file to the lender or agency (only after the applicant says yes) · update the status and history.

**What it may never do:** decide eligibility or the loan amount (fixed rules do that); share data or send an application without the applicant's yes; state anything that doesn't come from a rule, a document or the applicant; give a credit decision (the lender decides).

## 5. The applicant's journey

1. **Consent.** A plain-language notice listing each piece of data, why, and who sees it.
2. **About the business.** About 10 simple questions, plus two from the field questions: *which schemes have you heard of, and from whom?* and *did you try for a loan before, and where did it stall?* (answers help the applicant now and tell us where the system breaks).
3. **Existing loans.** Who they owe, how much, and the interest. Saathi shows the real yearly cost in rupees, for example *"₹40,000 from a moneylender at 3% a month costs you ₹14,400 a year; a MUDRA loan for the same amount would cost about ₹4,000–5,000."* Where the scheme or lender allows it, "repay a costly loan" can be part of the loan purpose.
4. **Choose a path.** Fixed rules check every scheme in the catalog (section 7). Each result shows its reasons and official source. The applicant picks a scheme, or, if none fits or they prefer, the plain bank loan (section 8).
5. **Proof of income.** Bank statement, UPI app statement, or photos of SHG / dairy records and bills, turned into an income summary with a trust level (section 9).
6. **Safe loan amount.** The instalment the weakest month can pay, and the loan size that fits.
7. **Documents.** Only the ones the chosen path needs, checked on the phone; Aadhaar number hidden except the last 4 digits.
8. **Review and approve.** The full application is shown and read out; the applicant approves or changes it.
9. **Send.** Scheme path: to the lender or agency the applicant chooses, plus steps for the government portal (JanSamarth / PMEGP) using the same details. Plain bank-loan path: to the lender the applicant chooses.
10. **Track.** Status, reminders, questions from the lender or agency, and what to do if it gets stuck.

### 5.1 When the applicant is an SHG or group enterprise

- The group is the applicant; the leader (or a helper) fills it in, and each member who shares data gives their own consent.
- Extra details: members, the group's bank account and savings, its internal loan and repayment record, federation membership, and the group's resolution to borrow.
- Group schemes (SHG bank linkage, Prerana, Stree Shakti and similar) are matched against the group, not one person.
- Proof of income includes the group's account statement and its books.

## 6. The lender's and agency's journey

1. Sees files the applicants have approved.
2. Opens a file: details, income summary with trust level, documents, which path (scheme and why, with sources, or plain bank loan), and any guarantee that applies (CGFMU for MUDRA, CGTMSE for other collateral-free loans to micro and small units).
3. Asks for anything missing; the request goes to the applicant and the agent.
4. Records the outcome: approved, rejected with a reason, loan given (or, for an agency, subsidy approved and released).
5. Later, records repayment (on time / late) at 3, 6 and 12 months, with the applicant's consent. This is what lets the readiness score be calibrated (section 10).

**Measuring the cost of an incomplete file ("Following the money").** For every file, the dashboard records how many times the officer had to ask for something, how long each round took, and the total days from receipt to decision. Reports compare this with the lender's usual figures (asked in field interviews) to show, in rupees and days, what Saathi saves per file.

## 7. How schemes are chosen

**Rule:** the catalog holds any central or Karnataka scheme that gives a **loan, subsidy, interest help or guarantee** to a **small business owner or SHG**. Training-only or award schemes are shown only as "also useful".

**How a scheme gets in:**
1. Take its official guidelines.
2. Write each condition as a yes/no check, linked to the exact line it came from. (The AI may draft this; a person checks every condition against the source before it goes live.)
3. Store every scheme in the same shape: name, who runs it, states, who it is for (person or group), what it gives, conditions, documents, where and when to apply, source, last-checked date.
4. Add test cases (example applicants with the right answer) for each scheme.

**How a scheme is matched:** every condition is ✅ met, ❌ not met or ❓ unknown. All met → **eligible**; none failed but some unknown → **maybe** (the agent asks only those questions); any failed → **not eligible** (show which and why). Eligible ones are ranked: subsidy first, then lower interest, then plain loan, then fit with the amount needed.

**Application windows.** Many Karnataka corporation schemes open for applications only for a few weeks a year (most 2026–27 calls had closed by November 2026). Each scheme stores its current window; the agent says "open now", "closed, opens again around …", and reminds the applicant when it opens.

**Waves:** all central schemes first, then Karnataka, then one state at a time.

### Candidate catalog for launch (every row to be checked against the official source before it goes live)

**Central**

| Scheme | Gives | For |
|---|---|---|
| PM MUDRA Yojana | Loan up to ₹20 lakh (₹10–20 lakh only after repaying an earlier ₹5–10 lakh MUDRA loan); CGFMU guarantee | Non-farm micro businesses, incl. dairy, poultry |
| PMEGP (2.0) | 15–35% subsidy on a bank loan | New units only |
| Stand-Up India | Loan ₹10 lakh – ₹1 crore | Women, SC/ST; first business |
| PM SVANidhi | Small working-capital loans | Street vendors |
| PM Vishwakarma | Low-interest loans + toolkit | Listed traditional trades |
| PMFME | Subsidy for food-processing units | Micro food processors, SHGs |
| SHG bank linkage (DAY-NRLM) | Bank loans to SHGs, interest help | SHGs |
| National corporations (NSFDC, NSTFDC, NBCFDC, NMDFC, NSKFDC) | Low-interest loans | SC, ST, backward classes, minorities, safai karamcharis |
| CGTMSE / CGFMU | Guarantee to the lender | Shown to the lender officer, not applied for by the applicant |

**Karnataka**

| Scheme | Run by | Gives | For |
|---|---|---|---|
| CMEGP (Chief Minister's Employment Generation Programme) | KVIB with District Industries Centre | Subsidy on a bank loan for a new unit | Rural new units; higher for special categories |
| Udyogini | Karnataka State Women's Development Corporation | Subsidised loan | Women micro-entrepreneurs |
| Self-employment (direct loan / bank-linked) | Dr. B.R. Ambedkar Development Corporation | Subsidy / low-interest loan | Scheduled Castes |
| Self-employment schemes | Maharshi Valmiki ST Development Corporation | Subsidy / low-interest loan | Scheduled Tribes |
| Self-employment schemes | D. Devaraj Urs Backward Classes Development Corporation | Subsidy / low-interest loan | Backward classes |
| Shramashakthi, self-employment | Karnataka Minorities Development Corporation | Low-interest loan / subsidy | Minorities |
| Swavalambi Sarathi | Several of the above corporations | Subsidy on a vehicle for business | SC, ST, backward classes, minorities |
| Prerana | State scheme for SC/ST SHGs | Subsidy + low-interest loan | SC/ST self-help groups |
| Stree Shakti / SHG support | Women and Child Development Department | Revolving fund, low-interest bank credit | Women's SHGs |
| Industrial Policy 2025–30 (MSME incentives) | Department of Industries and Commerce | Capital subsidy, possibly interest subsidy | Micro and small units; higher for special categories |

## 8. The plain bank-loan path

For applicants no scheme fits (for example a General-category man with a running business who wants ₹25 lakh), or who don't want one.

- **What we prepare:** the same complete file (business details, income summary, documents, safe loan amount), plus the loan type that fits the purpose: a **term loan** to buy machines or equipment, a **working-capital loan or overdraft** to run the business, and others the lender offers.
- **Guarantee:** if the unit is a micro or small enterprise, the file notes that the lender can cover the loan under **CGTMSE**, so collateral may not be needed. Udyam registration helps here.
- **The rules are the lender's, not the government's.** Saathi doesn't claim the applicant "qualifies". It shows what lenders usually look at (steady income, the instalment the weakest month can carry, existing loans, credit history, how long the business has run) and how this file looks against each, with plain reasons. The lender decides.
- **Where it goes:** to the lender the applicant chooses. Showing several lenders' offers side by side is not in version 1 (if we do it later, RBI's Digital Lending Directions apply).
- **The agent still drives it:** collects what's missing, follows up, relays the lender's questions, and explains a rejection with the next option.

## 9. Proof of income you can trust

An uploaded statement is only as trustworthy as whoever uploaded it, and a PDF can be edited. Trust comes from three things: **where the data comes from**, **whether it checks out**, and **whether it looks like real business**. Then we tell the lender **how much to trust it**.

### 9.1 Where the data comes from

| Source | Trust | When |
|---|---|---|
| Account Aggregator: the bank sends the statement directly, digitally signed, with the applicant's consent | Highest: can't be edited | Later, through a licensed partner |
| Bank e-statement downloaded from net banking (often digitally signed or password-locked by the bank) | High, if the signature checks out | Version 1 |
| UPI app business statement (PhonePe, Google Pay, Paytm) | Medium: cross-checked with the bank statement | Version 1 |
| Photos of passbook, SHG book, dairy slips, bills | Low: supporting proof only | Version 1 |
| What the applicant says | Lowest: an estimate only | Version 1 |

### 9.2 Does it check out

- **Balances add up:** each month, opening + money in − money out = closing. Edited statements often break this.
- **Bank's seal:** check the bank's digital signature where the PDF has one; look for signs the file was edited.
- **Name matches:** the account holder's name matches the applicant's Aadhaar and PAN (or the group's name).
- **Account matches:** the account number matches the passbook (last 4 digits).
- **Recent and long enough:** covers the last 6–12 months and was downloaded recently.
- **UPI app vs bank:** UPI app payments must show up as money arriving in the bank account. A big gap is flagged.

### 9.3 Does it look like real business

- **Many different customers:** many small payments from many payers is normal. A few big payments from the same few people is flagged.
- **Money going round:** money that comes in from someone and goes straight back to them is flagged and not counted.
- **Sudden jump before applying:** a spike in the last 1–2 months is flagged; the steady months are used.
- **Not income:** transfers between the applicant's own accounts, loans received and refunds are removed.
- **Steady pattern:** regular days, weeks and seasons that fit the business.

### 9.4 What the lender sees

Every income summary shows the monthly income, the weakest month, money going out, and a **trust level** listing exactly what was checked, for example:

> **Income: ₹38,000 a month (weakest month ₹29,000)**
> Source: bank e-statement, signature verified ✅ · Balances add up ✅ · Name and account match ✅
> 412 different payers in 12 months ✅ · No money going round ✅
> ⚠ Only money received by UPI and bank. Cash sales not included. This is not profit.

The lender still makes its own final check. Saathi makes it fast and clear; it does not replace it.

### 9.5 Limits we say openly

- Money received is not profit. We also show money going out, and ask the applicant for main costs.
- Cash sales don't show. SHG books, dairy slips and bills support the case.
- Seasonal businesses need about 12 months. A business under 6 months old has thin history and gets a lower trust level, not a fake high one.

## 10. Readiness score: explained, fair and calibrated

The problem statement requires any risk assessment to be **calibrated, fair across gender and region, and explainable**.

- **What it is:** a readiness guide for the applicant and a summary for the lender. It is **never a credit decision**.
- **Inputs:** only business and money facts: income steadiness, the weakest month against the instalment, existing loans and their cost, years in business, the trust level of the income proof, completeness of documents. **Gender, caste, religion, region and name are never inputs**, and we check that no input secretly stands in for them.
- **Explained:** every score comes with plain reasons ("weakest month covers the instalment 1.4 times", "moneylender loan at 36% a year").
- **Calibrated, in stages:**
  1. *Version 1:* a simple score with fixed, published weights, clearly labelled **"not yet calibrated"**.
  2. *From launch:* record what happens to each loan (approved, repaid on time, late) from the lender dashboard, with consent.
  3. *Once there are enough outcomes:* check that predicted readiness matches what actually happened (calibration), and adjust.
- **Fair:** every month, compare results by gender and by region (district, rural/urban): how often each group is marked ready, and how often ready applicants actually repay. Large gaps are investigated and fixed before the score is used further.
- **Published:** a short public page explaining the inputs, the weights, the latest calibration and fairness results.

## 11. Who pays

- **Free for applicants, always.** No fee, no commission, no "processing charge". Saathi says this at the start and never asks for money, an OTP or a PIN.
- **Lenders pay per complete file** they receive through Saathi, because a complete, checked file saves them time and repeat visits (measured in section 6).
- **The fee is flat.** It never depends on the loan amount or on approval, so Saathi never gains by pushing bigger loans or weaker files.
- Scheme agencies and the government may also pay for complete scheme applications (to be explored).
- **Regulation:** if a lender pays Saathi for files, Saathi likely acts as that lender's lending service provider under RBI's Digital Lending Directions 2025, with the duties that brings (disclosures, grievance redress, data rules). This must be settled with a lawyer and the first lending partner before charging.

## 12. Parts of the system

Accounts and login (phone OTP for applicants and helpers; separate logins for lenders, agencies, federations) · Consent records (withdraw, delete) · Applicant profile (person or group) · Existing loans and their cost · Scheme catalog and rules (admin-editable, versioned, sourced, tested, with application windows) · Plain bank-loan file (loan type, what lenders look at) · Income proof with trust level · Loan calculator · Readiness score (explained, fairness-checked, calibrated over time) · Documents · Application file · Lender dashboard · Agency dashboard · Federation view · Tracking and reminders · Outcome and repayment records · AI agent · Reports (files started and finished, where people drop out, rounds and days per file, savings per file, fairness and calibration).

## 13. Rules we must follow

- Every eligibility claim cites its official source.
- The applicant approves every application and every share of data.
- India's data protection law (DPDP Act 2023 and Rules 2025): itemised plain-language notice, consent records, data kept in India.
- We don't lend or take money from applicants. If lenders pay us, or we show lenders' offers, RBI's Digital Lending Directions 2025 apply.
- The readiness score is never a credit decision, never uses gender, caste, religion, region or name, and is checked for calibration and fairness.

## 14. Not in version 1

WhatsApp · Account Aggregator · direct submission into JanSamarth / PMEGP · states other than Karnataka · languages other than Kannada, Hindi, English · showing several lenders' offers side by side · charging lenders (until the legal question in section 11 is settled).

## 15. To find out in the field

The six questions from the problem statement, asked of owners, SHGs, agents and branch managers before we lock the details:

1. Which schemes has this business heard of, and from whom?
2. What did the last loan attempt require, and where did it stall?
3. What does the agent charge, and what does he actually do?
4. What informal records exist, and would the owner share them?
5. What does a branch manager need to see before saying yes?
6. Why do eligible applicants drop out midway?

And for "Following the money": how many staff hours, visits and rounds of back-and-forth an incomplete file costs a lender today. Questions 1 and 2 are also asked inside the product (step 2 of the journey), so the answers keep coming after launch.

## Sources

- Problem statement: Tech4Bharat 2026, problem 3.2.
- Account Aggregator: [Sahamati H1 FY26](https://sahamati.org.in/wp-content/uploads/2026/01/Credit-Reimagined-H1-FY26-Abridged-1.pdf), [Sahamati on MSMEs](https://sahamati.org.in/wp-content/uploads/2026/04/Open_Finance_From_inclusion_to_empowerment_of_MSMEs.pdf), [Accion](https://www.accion.org/article/how-indias-account-aggregator-framework-is-changing-msme-lending/)
- UPI data limits: [Business Standard](https://www.business-standard.com/opinion/editorial/the-next-frontier-126091601393_1.html), [CGAP](https://www.cgap.org/research/publication/leveraging-transactional-data-for-micro-and-small-enterprise-lending), [UPI underwriting guide](https://javajack.github.io/b2b-lending-india/06-underwriting/upi-pos-transaction-underwriting/)
- MUDRA and CGFMU: [PIB, Oct 2024](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2024/oct/doc20241029426401.pdf), [NCGTC FAQ](https://www.ncgtc.in/content/products/0/20250218/FAQ_updated_18_Feb_2025_3e257c4981.pdf)
- JanSamarth and PMEGP: [Department of Financial Services](https://financialservices.gov.in/node/4300), [PIB, Jun 2026](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/jun/doc202665884401.pdf)
- Rules: [RBI Digital Lending Directions 2025](https://www.rbi.org.in/SCRIPTS/BS_ViewMasDirections.aspx?id=12848), [DPDP Rules 2025](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf)
- Karnataka: [SLBC Karnataka state schemes through banks](https://slbckarnataka.com/UserFiles/slbc/State%20Govt%20scheme%20details.pdf), [Karnataka welfare schemes (govt-hosted)](https://cdnbbsr.s3waas.gov.in/s3ec02640258597cbc50037072712f964c/uploads/2025/07/2025071013.pdf), [Karnataka Industrial Policy 2025–30](https://investkarnataka.co.in/wp-content/uploads/2025/02/IndustrialPolicy2025_PrintPagesSingle_.pdf), [DC-MSME Karnataka](https://dcmsme.gov.in/Karnataka.aspx), [myScheme: Prerana](https://www.myscheme.gov.in/schemes/prerana), [CMEGP overview](https://www.karnataka.com/govt/chief-ministers-self-employment-generation-programme-karnataka), [Swavalambi Sarathi](https://www.karnataka.com/govt/swavalambi-sarathi-scheme/)
