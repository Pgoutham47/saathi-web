import type { BankTerms, SlowMonth } from '../lending/bank-offer.js';
// Database tables, declared with Drizzle. drizzle-kit generates the migrations from this file.
import { sql } from 'drizzle-orm';
import { bigint, boolean, bytea, check, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import type { Facts } from '../profile/facts.js';
import type { ParsedStatement, SignatureInfo } from '../income/types.js';
import type { SchemeData } from '../schemes/scheme.schema.js';
import type { TeamQuestion, TeamReport } from '../team/types.js';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export const ROLES = ['applicant', 'helper', 'lender', 'agency', 'federation', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const LANGUAGES = ['en', 'kn', 'hi'] as const;
export type Language = (typeof LANGUAGES)[number];

/**
 * Everyone who signs in. Applicants and helpers sign in with a phone number,
 * staff (lenders, agencies, federations, admins) with an email and password.
 * Deleting an account removes its personal details and keeps the id, so the
 * history log and consent records still make sense without them.
 */
export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    role: text('role', { enum: ROLES }).notNull(),
    phone: text('phone'),
    email: text('email'),
    passwordHash: text('password_hash'),
    name: text('name'),
    language: text('language', { enum: LANGUAGES }).notNull().default('en'),
    createdAt: at('created_at').notNull().defaultNow(),
    deletedAt: at('deleted_at'),
  },
  (t) => [
    uniqueIndex('users_phone_key').on(t.phone).where(sql`${t.phone} is not null`),
    uniqueIndex('users_email_key').on(t.email).where(sql`${t.email} is not null`),
  ],
);

/** Signed-in browsers, kept for @nestjs/authentication. Only the SHA-256 of the cookie token is stored. */
export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
    lastActiveAt: at('last_active_at').notNull(),
    mfa: text('mfa', { enum: ['pending', 'verified'] }),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  },
  (t) => [index('sessions_user_id_idx').on(t.userId), index('sessions_expires_at_idx').on(t.expiresAt)],
);

/** One-time sign-in codes sent to a phone. Only an HMAC of the code is stored; one live code per phone. */
export const phoneCodes = pgTable(
  'phone_codes',
  {
    phone: text('phone').primaryKey(),
    codeHash: text('code_hash').notNull(),
    attempts: integer('attempts').notNull().default(0),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
  },
  (t) => [index('phone_codes_expires_at_idx').on(t.expiresAt)],
);

/**
 * What each person agreed to: which version of the notice, in which language, and when.
 * Holds no personal details, so it is kept as proof of consent after an account is deleted.
 */
export const consents = pgTable(
  'consents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    noticeVersion: text('notice_version').notNull(),
    language: text('language', { enum: LANGUAGES }).notNull(),
    givenAt: at('given_at').notNull().defaultNow(),
    withdrawnAt: at('withdrawn_at'),
  },
  (t) => [index('consents_user_id_idx').on(t.userId)],
);

/**
 * The person's own yes to AI: their answers, documents, statements and file sent to Claude (Anthropic, in the USA).
 * Separate from the notice and off until they say yes on their own phone; a helper can't give it. Withdrawn at any time.
 * Holds no personal details, so it is kept as proof after an account is deleted.
 */
export const aiConsents = pgTable(
  'ai_consents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    noticeVersion: text('notice_version').notNull(),
    language: text('language', { enum: LANGUAGES }).notNull(),
    givenAt: at('given_at').notNull().defaultNow(),
    withdrawnAt: at('withdrawn_at'),
  },
  (t) => [index('ai_consents_user_id_idx').on(t.userId)],
);

/**
 * The history log: every important action, who did it, to whom, and when.
 * Never holds personal details (no phone numbers, names or document data): only ids and what happened.
 */
export const auditEvents = pgTable(
  'audit_events',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    at: at('at').notNull().defaultNow(),
    actorId: uuid('actor_id'),
    subjectId: uuid('subject_id'),
    action: text('action').notNull(),
    details: jsonb('details').$type<Record<string, string | number | boolean | null>>(),
  },
  (t) => [index('audit_events_subject_idx').on(t.subjectId, t.at)],
);

// ---------------------------------------------------------------------------
// Phase 1: schemes, the applicant's answers, applications and the agent's conversation.

export const SCHEME_VERSION_STATUSES = ['draft', 'in_review', 'live', 'retired', 'rejected'] as const;
export type SchemeVersionStatus = (typeof SCHEME_VERSION_STATUSES)[number];

/**
 * Every version of every scheme's rules. Only one version per scheme is live.
 * A version goes live only when a second admin, not its author, has checked it against the sources.
 */
export const schemeVersions = pgTable(
  'scheme_versions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    schemeId: text('scheme_id').notNull(),
    version: integer('version').notNull(),
    data: jsonb('data').$type<SchemeData>().notNull(),
    status: text('status', { enum: SCHEME_VERSION_STATUSES }).notNull().default('draft'),
    createdBy: uuid('created_by').notNull().references(() => users.id),
    createdAt: at('created_at').notNull().defaultNow(),
    submittedAt: at('submitted_at'),
    reviewedBy: uuid('reviewed_by').references(() => users.id),
    reviewedAt: at('reviewed_at'),
    reviewNote: text('review_note'),
  },
  (t) => [
    uniqueIndex('scheme_versions_scheme_version_idx').on(t.schemeId, t.version),
    uniqueIndex('scheme_versions_one_live_idx').on(t.schemeId).where(sql`${t.status} = 'live'`),
    check('scheme_versions_two_people', sql`${t.reviewedBy} is null or ${t.reviewedBy} <> ${t.createdBy}`),
  ],
);

/** The applicant's answers about themselves and their business, reused across applications. */
export const profiles = pgTable('profiles', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id),
  facts: jsonb('facts').$type<Facts>().notNull().default({}),
  updatedAt: at('updated_at').notNull().defaultNow(),
});

export const LENDER_TYPES = ['moneylender', 'shg', 'bank', 'mfi', 'family_friends', 'other'] as const;

/** Loans the applicant has now, to show what they really cost. */
export const existingLoans = pgTable(
  'existing_loans',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    lenderType: text('lender_type', { enum: LENDER_TYPES }).notNull(),
    amount: integer('amount').notNull(),
    /** Interest in hundredths of a percent (300 = 3%). */
    rateBasisPoints: integer('rate_basis_points').notNull(),
    ratePeriod: text('rate_period', { enum: ['month', 'year'] }).notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (t) => [index('existing_loans_user_idx').on(t.userId)],
);

export const APPLICATION_STAGES = ['interview', 'results', 'chosen'] as const;
export type ApplicationStage = (typeof APPLICATION_STAGES)[number];

export interface ApplicationChoice {
  path: 'scheme' | 'bank_loan';
  schemeId?: string;
  schemeVersionId?: string;
  /** The scheme's result when it was chosen. */
  status?: 'eligible' | 'maybe';
}

/** One attempt to get a loan or a scheme. The agent works on one application at a time. */
export const applications = pgTable(
  'applications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    monthlyExpenses: integer('monthly_expenses'),
    stage: text('stage', { enum: APPLICATION_STAGES }).notNull().default('interview'),
    choice: jsonb('choice').$type<ApplicationChoice>(),
    /** The model's own conversation (tool calls included), kept so the agent can carry on. */
    agentHistory: jsonb('agent_history').$type<unknown[]>().notNull().default([]),
    /** Questions the applicant answered "not sure": not asked again in this interview (the results still offer them). */
    skippedFacts: jsonb('skipped_facts').$type<string[]>().notNull().default([]),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at').notNull().defaultNow(),
    closedAt: at('closed_at'),
  },
  (t) => [uniqueIndex('applications_one_open_idx').on(t.userId).where(sql`${t.closedAt} is null`)],
);

/** What the applicant sees of the conversation. */
export const agentMessages = pgTable(
  'agent_messages',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id),
    role: text('role', { enum: ['agent', 'applicant'] }).notNull(),
    text: text('text').notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (t) => [index('agent_messages_application_idx').on(t.applicationId, t.id)],
);

// ---------------------------------------------------------------------------
// Phase 2: proof of income (bank and UPI statements, photos of records).

export const INCOME_DOCUMENT_KINDS = ['bank_statement', 'upi_statement', 'photo'] as const;
export const INCOME_PHOTO_KINDS = ['shg_book', 'dairy_slip', 'bill', 'passbook', 'other'] as const;
/** read: understood · unsupported: a bank or app we can't read yet · unreadable: not a statement · needs_password · stored: a photo, kept as it is. */
export const INCOME_DOCUMENT_STATUSES = ['read', 'unsupported', 'unreadable', 'needs_password', 'stored'] as const;

/**
 * Files the applicant gives as proof of income, with what was read from them.
 * The file itself is kept (a lender may want to see it); a PDF password is never stored.
 * Removed with the application (delete my data removes applications).
 */
export const incomeDocuments = pgTable(
  'income_documents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    kind: text('kind', { enum: INCOME_DOCUMENT_KINDS }).notNull(),
    photoKind: text('photo_kind', { enum: INCOME_PHOTO_KINDS }),
    status: text('status', { enum: INCOME_DOCUMENT_STATUSES }).notNull(),
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    size: integer('size').notNull(),
    sha256: text('sha256').notNull(),
    content: bytea('content').notNull(),
    /** Which bank or app format was read, e.g. "sbi-pdf". */
    format: text('format'),
    parsed: jsonb('parsed').$type<ParsedStatement>(),
    signature: jsonb('signature').$type<SignatureInfo>(),
    /** Last 4 digits of the account number from the passbook, as the applicant typed them. */
    passbookLast4: text('passbook_last4'),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (t) => [
    index('income_documents_application_idx').on(t.applicationId, t.createdAt),
    uniqueIndex('income_documents_same_file_idx').on(t.applicationId, t.sha256),
  ],
);

// ---------------------------------------------------------------------------
// Phase 3: documents, Udyam and the application file the applicant approves.

export const DOCUMENT_KINDS = [
  'aadhaar',
  'pan',
  'voter_id',
  'driving_licence',
  'address_proof',
  'photo',
  'quotation',
  'project_report',
  'caste_certificate',
  'rural_certificate',
  'education_certificate',
  'business_proof',
  'udyam_certificate',
  'other',
  // Phase 6: a group's resolution to borrow, signed by its members
  'group_resolution',
  // A balance sheet, profit and loss account or tax return: banks ask for 2 years of them from ₹2 lakh
  'business_accounts',
] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

/**
 * Document photos and files for the application. The file is kept encrypted in the document store
 * (never in the database, never in plain text); a rejected file is not kept, only the reason.
 * The Aadhaar number is never stored: only its last 4 digits.
 */
export const documents = pgTable(
  'documents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    kind: text('kind', { enum: DOCUMENT_KINDS }).notNull(),
    status: text('status', { enum: ['accepted', 'rejected'] }).notNull(),
    /** Why it was rejected (a code; the words are in documents/reasons.ts). */
    reason: text('reason'),
    reasonValues: jsonb('reason_values').$type<Record<string, string>>(),
    /** Where the encrypted file is in the document store. Null when rejected. */
    storageKey: text('storage_key'),
    mimeType: text('mime_type').notNull(),
    size: integer('size').notNull(),
    sha256: text('sha256').notNull(),
    aadhaarLast4: text('aadhaar_last4'),
    /** matched: the name on it matches the applicant's · not_checked: no reader was available. */
    nameCheck: text('name_check', { enum: ['matched', 'not_checked'] }),
    readBy: text('read_by', { enum: ['claude', 'none'] }).notNull(),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (t) => [index('documents_application_idx').on(t.applicationId, t.createdAt)],
);

/** The business's Udyam (MSME) registration, if it has one. One per applicant. */
export const udyamRegistrations = pgTable('udyam_registrations', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id),
  status: text('status', { enum: ['registered', 'not_registered'] }).notNull(),
  number: text('number'),
  updatedAt: at('updated_at').notNull().defaultNow(),
});

/**
 * The applicant's yes to one exact version of the application file (its digest).
 * Any change afterwards makes a new digest, so the old yes no longer counts. Sending needs a yes to the current file.
 */
export const applicationApprovals = pgTable(
  'application_approvals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    digest: text('digest').notNull(),
    language: text('language', { enum: LANGUAGES }).notNull(),
    /** The file exactly as approved (Aadhaar as last 4 digits only). */
    snapshot: jsonb('snapshot').$type<Record<string, unknown>>().notNull(),
    approvedAt: at('approved_at').notNull().defaultNow(),
    sentAt: at('sent_at'),
  },
  (t) => [
    index('application_approvals_application_idx').on(t.applicationId, t.approvedAt),
    uniqueIndex('application_approvals_one_sent_idx').on(t.applicationId).where(sql`${t.sentAt} is not null`),
  ],
);

// ---------------------------------------------------------------------------
// Phase 4: lenders and agencies receive the approved file, ask for missing items, decide, and the applicant follows each step.
// The contract other phases rely on is in docs/notes/phase4-contract.md.

export const ORGANISATION_KINDS = ['lender', 'agency'] as const;
export type OrganisationKind = (typeof ORGANISATION_KINDS)[number];

/** A bank branch (lender) or a scheme agency office (District Industries Centre, KVIB, a Karnataka corporation), in one district. */
export const organisations = pgTable(
  'organisations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: text('kind', { enum: ORGANISATION_KINDS }).notNull(),
    /** A short stable name for set-up and routing, e.g. "demo-kolar". */
    code: text('code').notNull(),
    name: text('name').notNull(),
    /** A district key from profile/facts.ts (e.g. "kolar"); null means it serves every district. */
    district: text('district'),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('organisations_code_key').on(t.code)],
);

/** Which organisation a lender or agency officer works for (one each). */
export const staffMemberships = pgTable('staff_memberships', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id),
  organisationId: uuid('organisation_id')
    .notNull()
    .references(() => organisations.id),
  createdAt: at('created_at').notNull().defaultNow(),
});

/**
 * Where a sent file goes. routeKey is a scheme id, "bank_loan", or a default for a kind of scheme: "@lender" (bank-routed
 * schemes and the plain bank loan) or "@agency". district null means any district. The most specific rule wins.
 */
export const routingRules = pgTable(
  'routing_rules',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    routeKey: text('route_key').notNull(),
    district: text('district'),
    organisationId: uuid('organisation_id')
      .notNull()
      .references(() => organisations.id),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('routing_rules_key_district_idx').on(t.routeKey, sql`coalesce(${t.district}, '*')`)],
);

/** Where a file is. See docs/notes/phase4-contract.md for what each means and which moves are allowed. */
export const LENDING_FILE_STATUSES = [
  'unrouted',
  'received',
  'waiting_on_applicant',
  'reply_received',
  'approved',
  'offer_pending',
  'offer_accepted',
  'offer_declined',
  'rejected',
  'loan_given',
  'subsidy_approved',
  'subsidy_released',
] as const;
export type LendingFileStatus = (typeof LENDING_FILE_STATUSES)[number];

export const REJECTION_REASONS = ['income_too_low', 'existing_loans', 'credit_history', 'documents', 'not_eligible', 'no_funds', 'other'] as const;
export type RejectionReasonCode = (typeof REJECTION_REASONS)[number];

/** One sent application file, as the lender or agency handles it. Created when the applicant sends the approved file. */
export const lendingFiles = pgTable(
  'lending_files',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    /** The approval (the exact file the applicant said yes to) that was sent. */
    approvalId: uuid('approval_id')
      .notNull()
      .references(() => applicationApprovals.id, { onDelete: 'cascade' }),
    applicantId: uuid('applicant_id')
      .notNull()
      .references(() => users.id),
    organisationId: uuid('organisation_id').references(() => organisations.id),
    /** lender or agency: which desk handles it. */
    desk: text('desk', { enum: ORGANISATION_KINDS }).notNull(),
    path: text('path', { enum: ['scheme', 'bank_loan'] }).notNull(),
    schemeId: text('scheme_id'),
    district: text('district'),
    status: text('status', { enum: LENDING_FILE_STATUSES }).notNull(),
    receivedAt: at('received_at').notNull().defaultNow(),
    decidedAt: at('decided_at'),
    rejectionReason: text('rejection_reason', { enum: REJECTION_REASONS }),
    /** The officer's own words about a rejection (English). */
    rejectionNote: text('rejection_note'),
    loanAmount: integer('loan_amount'),
    loanGivenOn: text('loan_given_on'),
    subsidyAmount: integer('subsidy_amount'),
    subsidyApprovedOn: text('subsidy_approved_on'),
    subsidyReleasedOn: text('subsidy_released_on'),
    /** The applicant's yes to repayment being recorded at 3, 6 and 12 months; null when not given or withdrawn. */
    repaymentConsentAt: at('repayment_consent_at'),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('lending_files_application_key').on(t.applicationId),
    index('lending_files_organisation_idx').on(t.organisationId, t.status),
    index('lending_files_applicant_idx').on(t.applicantId),
  ],
);

/** Something the officer asked the applicant for, and the applicant's reply. Items asked together share a round. */
export const fileRequests = pgTable(
  'file_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    fileId: uuid('file_id')
      .notNull()
      .references(() => lendingFiles.id, { onDelete: 'cascade' }),
    round: integer('round').notNull(),
    askedBy: uuid('asked_by')
      .notNull()
      .references(() => users.id),
    /** document: a document of documentKind · question: an answer in words. */
    kind: text('kind', { enum: ['document', 'question'] }).notNull(),
    documentKind: text('document_kind', { enum: DOCUMENT_KINDS }),
    /** The officer's words (English); shown to the applicant as the officer's note. */
    note: text('note'),
    status: text('status', { enum: ['open', 'answered'] }).notNull().default('open'),
    askedAt: at('asked_at').notNull().defaultNow(),
    answeredAt: at('answered_at'),
    replyText: text('reply_text'),
    replyDocumentId: uuid('reply_document_id').references(() => documents.id, { onDelete: 'set null' }),
  },
  (t) => [index('file_requests_file_idx').on(t.fileId, t.round)],
);

export const bankOffers = pgTable('bank_offers', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  fileId: uuid('file_id').notNull().references(() => lendingFiles.id, { onDelete: 'cascade' }),
  terms: jsonb('terms').$type<BankTerms>().notNull(),
  slowMonth: jsonb('slow_month').$type<SlowMonth>(),
  offeredAt: at('offered_at').notNull().defaultNow(),
  accepted: boolean('accepted'),
  respondedAt: at('responded_at'),
}, (t) => [index('bank_offers_file_idx').on(t.fileId, t.id)]);

export const FILE_EVENT_TYPES = [
  'file.received',
  'file.unrouted',
  'file.opened',
  'request.asked',
  'request.answered',
  'decision.approved',
  'decision.rejected',
  'offer.published',
  'offer.accepted',
  'offer.declined',
  'loan.given',
  'subsidy.approved',
  'subsidy.released',
  'repayment.consent-given',
  'repayment.consent-withdrawn',
  'repayment.recorded',
] as const;
export type FileEventType = (typeof FILE_EVENT_TYPES)[number];

/**
 * Every step of a sent file, in order: the applicant's timeline, the "following the money" figures and the agent's
 * stuck-file checks all read this. Details hold ids, codes, amounts and dates, never names or phone numbers.
 */
export const fileEvents = pgTable(
  'file_events',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    fileId: uuid('file_id')
      .notNull()
      .references(() => lendingFiles.id, { onDelete: 'cascade' }),
    applicationId: uuid('application_id').notNull(),
    type: text('type', { enum: FILE_EVENT_TYPES }).notNull(),
    actorId: uuid('actor_id'),
    actorRole: text('actor_role', { enum: ['applicant', 'lender', 'agency', 'system'] }).notNull(),
    requestId: uuid('request_id'),
    details: jsonb('details').$type<Record<string, string | number | boolean | null>>(),
    at: at('at').notNull().defaultNow(),
  },
  (t) => [index('file_events_file_idx').on(t.fileId, t.id), index('file_events_type_at_idx').on(t.type, t.at)],
);

export const REPAYMENT_CHECKPOINTS = [3, 6, 12] as const;

/** How repayment is going at 3, 6 and 12 months after the loan was given. Only with the applicant's consent. */
export const repaymentRecords = pgTable(
  'repayment_records',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    fileId: uuid('file_id')
      .notNull()
      .references(() => lendingFiles.id, { onDelete: 'cascade' }),
    months: integer('months').notNull(),
    outcome: text('outcome', { enum: ['on_time', 'late'] }).notNull(),
    recordedBy: uuid('recorded_by')
      .notNull()
      .references(() => users.id),
    recordedAt: at('recorded_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('repayment_records_file_months_key').on(t.fileId, t.months), check('repayment_records_months', sql`${t.months} in (3, 6, 12)`)],
);

// ---------------------------------------------------------------------------
// Phase 5: the agent's to-do list per application, reminders by SMS, and alerts for the people who can help.

export const AGENT_TASK_KINDS = ['missing_documents', 'income_proof', 'approval', 'lender_request', 'lender_reply', 'scheme_window', 'next_option'] as const;
export type AgentTaskKind = (typeof AGENT_TASK_KINDS)[number];
/** open → reminded → followed_up → escalated (a person is alerted). Progress on the task starts it again at open. */
export const AGENT_TASK_STEPS = ['open', 'reminded', 'followed_up', 'escalated'] as const;
export type AgentTaskStep = (typeof AGENT_TASK_STEPS)[number];

/** What a task is about: ids and codes only, never names, numbers or amounts. */
export interface AgentTaskDetail {
  missing?: string[];
  schemeId?: string;
  opens?: string;
  fileId?: string;
  requestIds?: string[];
  rejectedSchemeId?: string | null;
  reason?: string | null;
  windowOpen?: boolean;
  suggestion?: { path: 'scheme' | 'bank_loan'; schemeId?: string; status?: 'eligible' | 'maybe' } | null;
}

/**
 * The agent's to-do list: one row per thing an application is waiting for. The agent opens and closes them from the
 * application's state, and follows up on the open ones. Only one open task per (application, key).
 */
export const agentTasks = pgTable(
  'agent_tasks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: AGENT_TASK_KINDS }).notNull(),
    /** Same thing, same key: "missing_documents", "lender_request:<file id>", "scheme_window:mudra:2027-01-15". */
    key: text('key').notNull(),
    waitingOn: text('waiting_on', { enum: ['applicant', 'lender', 'agency'] }).notNull(),
    status: text('status', { enum: ['open', 'done'] }).notNull().default('open'),
    step: text('step', { enum: AGENT_TASK_STEPS }).notNull().default('open'),
    detail: jsonb('detail').$type<AgentTaskDetail>().notNull().default({}),
    openedAt: at('opened_at').notNull(),
    /** When the task last moved (opened, or the applicant or officer made progress). */
    progressAt: at('progress_at').notNull(),
    /** When the current step was taken. */
    stepAt: at('step_at').notNull(),
    doneAt: at('done_at'),
  },
  (t) => [
    uniqueIndex('agent_tasks_one_open_idx').on(t.applicationId, t.key).where(sql`${t.status} = 'open'`),
    index('agent_tasks_status_idx').on(t.status, t.kind),
  ],
);

/**
 * Every SMS the agent sent or tried to send. Only to the applicant's own phone (the number is not copied here), only
 * from fixed templates with no Aadhaar, income or amounts. dedupe_key makes each reminder go at most once.
 */
export const smsMessages = pgTable(
  'sms_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    taskId: uuid('task_id').references(() => agentTasks.id, { onDelete: 'cascade' }),
    dedupeKey: text('dedupe_key').notNull(),
    template: text('template').notNull(),
    language: text('language', { enum: LANGUAGES }).notNull(),
    text: text('text').notNull(),
    status: text('status', { enum: ['sending', 'sent', 'failed'] }).notNull(),
    driver: text('driver').notNull(),
    providerRef: text('provider_ref'),
    createdAt: at('created_at').notNull(),
    sentAt: at('sent_at'),
  },
  (t) => [
    uniqueIndex('sms_messages_dedupe_idx').on(t.dedupeKey).where(sql`${t.status} <> 'failed'`),
    index('sms_messages_user_idx').on(t.userId, t.createdAt),
  ],
);

/** A file is stuck: a person who can help is asked to step in. helper: helpers, federations and admins see it. */
export const agentAlerts = pgTable(
  'agent_alerts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    taskId: uuid('task_id')
      .notNull()
      .references(() => agentTasks.id, { onDelete: 'cascade' }),
    audience: text('audience', { enum: ['helper', 'lender', 'agency'] }).notNull(),
    /** The task kind that is stuck. */
    reason: text('reason', { enum: AGENT_TASK_KINDS }).notNull(),
    /** Who has been waiting on: the applicant or the officer. */
    waitingOn: text('waiting_on', { enum: ['applicant', 'lender', 'agency'] }).notNull(),
    createdAt: at('created_at').notNull(),
    /** Set when the task gets done. */
    resolvedAt: at('resolved_at'),
  },
  (t) => [uniqueIndex('agent_alerts_task_audience_idx').on(t.taskId, t.audience), index('agent_alerts_open_idx').on(t.audience, t.resolvedAt)],
);

// ---------------------------------------------------------------------------
// Phase 6: SHGs and group enterprises as applicants, helpers who apply for someone with their consent, and federations.
// A group applies through its own `users` row (role applicant), so every Phase 1–5 table works for it unchanged.
// The contract other phases rely on is in docs/notes/phase6-groups-contract.md.

/** An SHG federation: sees its member groups and its helpers' applications. */
export const federations = pgTable(
  'federations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: text('code').notNull(),
    name: text('name').notNull(),
    /** A district key from profile/facts.ts; null for a state-level federation. */
    district: text('district'),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('federations_code_key').on(t.code)],
);

/** Which federation a federation login (role federation) works for. */
export const federationStaff = pgTable('federation_staff', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id),
  federationId: uuid('federation_id')
    .notNull()
    .references(() => federations.id),
  createdAt: at('created_at').notNull().defaultNow(),
});

export const GROUP_KINDS = ['shg', 'enterprise'] as const;
export type GroupKind = (typeof GROUP_KINDS)[number];

/**
 * A self-help group or group enterprise. applicant_id is the group's own account: its applications, answers and documents
 * hang off it. Only the leader (or a helper the leader linked) can act for it.
 */
export const groups = pgTable(
  'groups',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    applicantId: uuid('applicant_id')
      .notNull()
      .references(() => users.id),
    kind: text('kind', { enum: GROUP_KINDS }).notNull(),
    name: text('name').notNull(),
    district: text('district'),
    area: text('area', { enum: ['rural', 'urban'] }),
    /** When the group started (YYYY-MM-DD, the 1st of the month is fine). */
    formedOn: text('formed_on'),
    womenOnly: boolean('women_only').notNull().default(true),
    federationId: uuid('federation_id').references(() => federations.id),
    leaderId: uuid('leader_id')
      .notNull()
      .references(() => users.id),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at').notNull().defaultNow(),
    deletedAt: at('deleted_at'),
  },
  (t) => [uniqueIndex('groups_applicant_key').on(t.applicantId), index('groups_leader_idx').on(t.leaderId), index('groups_federation_idx').on(t.federationId)],
);

export const GROUP_MEMBER_ROLES = ['leader', 'secretary', 'treasurer', 'member'] as const;

/** The members the leader lists. A member's own yes to sharing her details is a code to her phone; the phone is not kept. */
export const groupMembers = pgTable(
  'group_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    groupId: uuid('group_id')
      .notNull()
      .references(() => groups.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    role: text('role', { enum: GROUP_MEMBER_ROLES }).notNull().default('member'),
    consentedAt: at('consented_at'),
    /**
     * The phone the member said yes from: a keyed hash (one phone, one member in all groups, as NRLM's one woman, one SHG)
     * and its last 4 digits, for the officer to confirm with her in person. Never the whole number.
     */
    consentPhoneTag: text('consent_phone_tag'),
    consentPhoneLast4: text('consent_phone_last4'),
    createdAt: at('created_at').notNull().defaultNow(),
  },
  (t) => [index('group_members_group_idx').on(t.groupId), uniqueIndex('group_members_consent_phone_idx').on(t.consentPhoneTag)],
);

/** The group's own records, as the leader reads them from the books. Photos of the books go in income_documents (shg_book). */
export const groupRecords = pgTable('group_records', {
  groupId: uuid('group_id')
    .primaryKey()
    .references(() => groups.id, { onDelete: 'cascade' }),
  /** Total savings in the group's account, in rupees. */
  savings: integer('savings'),
  /** Money lent to members and not yet repaid, in rupees. */
  internalLoans: integer('internal_loans'),
  meetingsPerMonth: integer('meetings_per_month'),
  meetingsLast6Months: integer('meetings_last_6_months'),
  booksUpdated: boolean('books_updated'),
  repayingOnTime: boolean('repaying_on_time'),
  updatedAt: at('updated_at').notNull().defaultNow(),
});

export const HELPER_KINDS = ['cyber_cafe', 'crp', 'bank_mitra', 'shg_leader', 'other'] as const;
export const HELPER_LINK_STATUSES = ['pending', 'active', 'paused', 'removed'] as const;

/** A helper (role helper): a cyber café, community resource person, bank mitra. Added by a federation or an admin. */
export const helperProfiles = pgTable('helper_profiles', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id),
  kind: text('kind', { enum: HELPER_KINDS }).notNull(),
  federationId: uuid('federation_id').references(() => federations.id),
  addedBy: uuid('added_by').references(() => users.id),
  createdAt: at('created_at').notNull().defaultNow(),
});

/**
 * A helper may act for an applicant (a person, or a group's account) only while the link is active: the applicant said yes
 * with a code sent to their phone (otp) or on their own device (own_device). The applicant can remove it at any time.
 */
export const helperLinks = pgTable(
  'helper_links',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    helperId: uuid('helper_id')
      .notNull()
      .references(() => users.id),
    applicantId: uuid('applicant_id')
      .notNull()
      .references(() => users.id),
    /** paused: an admin stopped this helper after a report that they asked for money (see helper_reports). */
    status: text('status', { enum: HELPER_LINK_STATUSES }).notNull().default('pending'),
    method: text('method', { enum: ['otp', 'own_device'] }),
    requestedAt: at('requested_at').notNull().defaultNow(),
    consentedAt: at('consented_at'),
    removedAt: at('removed_at'),
    removedBy: uuid('removed_by').references(() => users.id),
  },
  (t) => [
    uniqueIndex('helper_links_one_live_idx').on(t.helperId, t.applicantId).where(sql`${t.status} <> 'removed'`),
    index('helper_links_applicant_idx').on(t.applicantId),
  ],
);

/**
 * An owner says a helper asked them for money (Saathi is free for owners; helpers are paid by Saathi). helperId is null
 * for "someone else". A report changes no link or application on its own: an admin checks it and may pause the helper.
 * The reported helper never sees it.
 */
export const HELPER_REPORT_STATUSES = ['open', 'checked'] as const;
export const helperReports = pgTable(
  'helper_reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reporterId: uuid('reporter_id')
      .notNull()
      .references(() => users.id),
    helperId: uuid('helper_id').references(() => users.id),
    /** Rupees, if the owner knows. */
    amount: integer('amount'),
    note: text('note'),
    status: text('status', { enum: HELPER_REPORT_STATUSES }).notNull().default('open'),
    createdAt: at('created_at').notNull().defaultNow(),
    checkedAt: at('checked_at'),
    checkedBy: uuid('checked_by').references(() => users.id),
  },
  (t) => [index('helper_reports_status_idx').on(t.status, t.createdAt), index('helper_reports_reporter_idx').on(t.reporterId)],
);

/** Who acted for the applicant on an application: a helper, or the group's leader. Phase 7 counts helper-made applications from this. */
export const assistedApplications = pgTable(
  'assisted_applications',
  {
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    applicantId: uuid('applicant_id')
      .notNull()
      .references(() => users.id),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => users.id),
    actorKind: text('actor_kind', { enum: ['helper', 'group_leader'] }).notNull(),
    firstAt: at('first_at').notNull().defaultNow(),
    lastAt: at('last_at').notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.applicationId, t.actorId] }), index('assisted_applications_actor_idx').on(t.actorId)],
);

// ---------------------------------------------------------------------------
// The agent team (Dec 2026): four agents work on one application in order. Income detective → moneylender escape →
// mock bank manager → never give up. They advise; none of them approves, sends or changes an answer or a rule's number.

export const TEAM_AGENTS = ['income_detective', 'moneylender_escape', 'bank_manager', 'never_give_up'] as const;
export type TeamAgent = (typeof TEAM_AGENTS)[number];
/** waiting: inputs changed, a run is due · off: no AI (AGENT_MODE=scripted or no credentials) · failed: kept with the error code. */
export const TEAM_STATUSES = ['waiting', 'running', 'done', 'failed', 'off'] as const;
export type TeamStatus = (typeof TEAM_STATUSES)[number];

/**
 * What each agent last found for an application: one row per agent, replaced by each new run. The inputs' digest says
 * whether the report is still about the current proof. Removed with the application (delete my data).
 */
export const teamReports = pgTable(
  'team_reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    agent: text('agent', { enum: TEAM_AGENTS }).notNull(),
    status: text('status', { enum: TEAM_STATUSES }).notNull(),
    /** Digest of what the agent works from (documents, answers to its questions). A different digest means run again. */
    inputDigest: text('input_digest').notNull(),
    report: jsonb('report').$type<TeamReport>(),
    /** Questions the agent asked the helper or owner, with their answers. Answered ones are kept across runs. */
    questions: jsonb('questions').$type<TeamQuestion[]>().notNull().default([]),
    /** The model conversation of the last run, for checking what the agent did (photos replaced by their ids). */
    conversation: jsonb('conversation').$type<unknown[]>().notNull().default([]),
    error: text('error'),
    startedAt: at('started_at'),
    finishedAt: at('finished_at'),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('team_reports_one_per_agent_idx').on(t.applicationId, t.agent)],
);
