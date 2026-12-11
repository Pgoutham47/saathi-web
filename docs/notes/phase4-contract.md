# Phase 4 contract (lender and agency side)

What Phase 4 keeps stable for other phases (Phase 5: stuck files, rejection explanations). If this changes, this note changes with it.
Code: `apps/api/src/lending/`. Tables: `apps/api/src/db/schema.ts` (Phase 4 block at the end), migration `20261207155726_eminent_tinkerer`.

## Tables

| Table | One row per | Key columns |
|---|---|---|
| `organisations` | bank branch (`kind = 'lender'`) or agency office (`kind = 'agency'`: DIC, KVIB, a corporation) | `code` (unique, e.g. `canara-kolar`), `name`, `district` (fact key such as `kolar`; null = all districts) |
| `staff_memberships` | lender/agency officer | `user_id` → `organisation_id` |
| `routing_rules` | route | `route_key` (scheme id, `bank_loan`, `@lender` or `@agency`), `district` (null = any), `organisation_id` |
| `lending_files` | sent application (one per application) | `application_id`, `approval_id` (the exact approved file), `applicant_id`, `organisation_id` (null while `unrouted`), `desk` (`lender`/`agency`), `path`, `scheme_id`, `district`, `status`, `received_at`, `decided_at`, `rejection_reason`, `rejection_note`, `loan_amount`, `loan_given_on`, `subsidy_amount`, `subsidy_approved_on`, `subsidy_released_on`, `repayment_consent_at` |
| `file_requests` | item the officer asked for | `file_id`, `round`, `asked_by`, `kind` (`document`/`question`), `document_kind`, `note` (officer's English words), `status` (`open`/`answered`), `asked_at`, `answered_at`, `reply_text`, `reply_document_id` (→ `documents`) |
| `file_events` | step of a sent file (append-only) | `id` (increasing), `file_id`, `application_id`, `type`, `actor_id`, `actor_role` (`applicant`/`lender`/`agency`/`system`), `request_id`, `details` (ids, codes, amounts, dates only), `at` |
| `repayment_records` | checkpoint | `file_id`, `months` (3, 6, 12), `outcome` (`on_time`/`late`), `recorded_by` |

All of these go when the application is deleted (delete-my-data cascades from `applications`).

## File status (`lending_files.status`)

| Status | Meaning | Waiting on |
|---|---|---|
| `unrouted` | Sent, but no routing rule matched; an admin must add a rule | Saathi admin |
| `received` | With the lender/agency, nothing asked yet | Officer |
| `waiting_on_applicant` | At least one request is `open` | Applicant |
| `reply_received` | Every request answered; back with the officer | Officer |
| `approved` | Officer approved | Lender: record loan given · Agency: record subsidy approved |
| `rejected` | Officer rejected; `rejection_reason` (code) + `rejection_note` | Nobody (final) |
| `loan_given` | Lender recorded the loan (`loan_amount`, `loan_given_on`) | Final (repayment checkpoints follow) |
| `subsidy_approved` | Agency recorded subsidy approved (`subsidy_amount`, `subsidy_approved_on`) | Agency: release |
| `subsidy_released` | Agency recorded subsidy released (`subsidy_released_on`) | Final |

Moves: `received`/`reply_received` → `waiting_on_applicant` (ask) → `reply_received` (last open item answered).
`received`/`reply_received`/`waiting_on_applicant` → `approved`/`rejected`. `approved` → `loan_given` (lender) or `subsidy_approved` → `subsidy_released` (agency).
Asking is not allowed after a decision.

Rejection reason codes (`REJECTION_REASONS`): `income_too_low`, `existing_loans`, `credit_history`, `documents`, `not_eligible`, `no_funds`, `other`.

## Event types (`file_events.type`, `FILE_EVENT_TYPES`)

| Type | When | `details` |
|---|---|---|
| `file.received` | Applicant sent the file and a rule matched | `organisationId`, `desk` |
| `file.unrouted` | Sent, no rule matched | `routeKey`, `district` |
| `file.opened` | Officer first opened the file | — |
| `request.asked` | Officer asked for something ("lender asked for X") — one event per item | `round`, `kind`, `documentKind` |
| `request.answered` | Applicant replied | `round`, `kind`, `documentKind`, `withDocument` |
| `decision.approved` | Officer approved | — |
| `decision.rejected` | Officer rejected | `reason` (code) |
| `loan.given` | Lender recorded the loan | `amount`, `on` (YYYY-MM-DD) |
| `subsidy.approved` / `subsidy.released` | Agency recorded it | `amount` / `on` |
| `repayment.consent-given` / `repayment.consent-withdrawn` | Applicant's choice | — |
| `repayment.recorded` | Officer recorded a checkpoint | `months`, `outcome` |

## Service methods (`LendingModule` exports `FileStatusService` and `FileEventsBus`)

```ts
// apps/api/src/lending/file-status.service.ts
FileStatusService.fileFor(applicationId): Promise<FileSummary | null>
//   { fileId, applicationId, applicantId, status, desk, organisation: { id, name, district } | null, path, schemeId,
//     receivedAt, decidedAt, rejection: { reason, note } | null, openRequests: RequestSummary[], figures }
FileStatusService.timelineFor(applicationId): Promise<TimelineStep[]>
//   [{ id, type: FileEventType, at, actorRole, requestId, details }] oldest first (empty before sending)
FileStatusService.figuresFor(fileId): Promise<FileFigures>
//   { rounds, roundDays: number[], daysOpen, daysToDecision: number | null }   ("following the money")
FileStatusService.waitingFiles({ olderThanDays, now? }): Promise<WaitingFile[]>
//   open files whose last step is older than N days:
//   [{ fileId, applicationId, applicantId, status, waitingOn: 'applicant' | 'officer' | 'admin', since }]

// apps/api/src/lending/file-events.bus.ts — in-process, fired after the row is written
FileEventsBus.subscribe((event: FileEvent) => void | Promise<void>): () => void   // returns unsubscribe
//   FileEvent = { id, fileId, applicationId, type, actorId, actorRole, requestId, details, at }
//   A listener error is logged and never breaks the officer's or applicant's request.
```

Rounds: items asked together are one round. `roundDays[i]` = days from the round's ask to its last answer (or to now while open).
`daysToDecision` = days from `received_at` to `decided_at`. Days are calendar days, rounded to 1 decimal.

## HTTP (for reference)

Applicant: `GET /applications/:id/status` (timeline, open requests, repayment consent), `POST /applications/:id/requests/:requestId/reply`
(`{ text }`, or `{ documentId }` after uploading through Phase 3's `POST /applications/:id/documents`), `PUT /applications/:id/repayment-consent` (`{ given }`).
Staff (`lender`/`agency`): `GET /desk/files`, `GET /desk/files/:fileId`, `POST /desk/files/:fileId/requests`, `POST /desk/files/:fileId/decision`,
`POST /desk/files/:fileId/loan`, `POST /desk/files/:fileId/subsidy`, `POST /desk/files/:fileId/repayment`, `GET /desk/figures`.
Admin: `GET/POST /desk/admin/organisations`, `POST /desk/admin/members`, `POST /desk/admin/routes`.

## Sending

`ApplicationFileService.send()` (Phase 3) now calls `LendingService.deliver()` after marking the approval sent; the response gains
`sentTo: { name, desk } | null` (null = unrouted). Sending still needs the applicant's yes to the current file.
