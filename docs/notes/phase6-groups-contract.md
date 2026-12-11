# Phase 6 contract (groups, helpers, federation)

What Phase 6 keeps stable for other phases (Phase 7 reports count group and helper-made applications from this).
Code: `apps/api/src/groups/`, `apps/api/src/helpers/`, `apps/api/src/federation/`. Tables: Phase 6 block at the end of `apps/api/src/db/schema.ts`.

## The big idea: a group is an applicant account

- Each SHG or group enterprise gets its **own row in `users`** (`role = 'applicant'`, `name` = the group's name, no phone, no email).
  Its applications, answers (`profiles`), documents, income proof, application file, approval, lending file, agent tasks and alerts are
  the normal Phase 1–5 rows, all with `user_id` / `applicant_id` = **the group's user id**.
- The leader (or a linked helper) works on it by "acting for" the group: the API then treats the group as the signed-in applicant.
  The same "acting for" is how a helper works on a vendor's application. Nothing is copied into a second set of tables.

## How to tell what kind of application it is

| Question | Answer |
|---|---|
| Is this a **group application**? | `applications.user_id` is in `groups.applicant_id` (where `groups.deleted_at is null` for live groups). The group's `profiles.facts.applicant_type = 'group'` too. |
| Is it a **helper-made application**? | A row in `assisted_applications` with that `application_id` and `actor_kind = 'helper'`. |
| Did the group leader work on it? | A row in `assisted_applications` with `actor_kind = 'group_leader'`. |
| Which federation? | Group: `groups.federation_id`. Helper-made: `helper_profiles.federation_id` of `assisted_applications.actor_id`. |

`assisted_applications` has one row per (application, person acting), written the first time that person acts on the application
and updated (`last_at`) after. An application can have both a leader row and a helper row.

## Tables (all new, nothing changed in older tables)

| Table | One row per | Key columns |
|---|---|---|
| `federations` | SHG federation | `code` (unique), `name`, `district` |
| `federation_staff` | federation login (`users.role = 'federation'`) | `user_id` → `federation_id` |
| `groups` | SHG or group enterprise | `applicant_id` (→ `users`, the group's own account, unique), `kind` (`shg` / `enterprise`), `name`, `district`, `area`, `formed_on` (YYYY-MM-DD), `women_only`, `federation_id` (nullable), `leader_id` (→ `users`), `created_at`, `deleted_at` |
| `group_members` | member listed by the leader | `group_id`, `name`, `role` (`leader` / `secretary` / `treasurer` / `member`), `consented_at` (member's own yes by a code to her phone; the phone is not stored) |
| `group_records` | group (1:1) | `group_id`, `savings` (₹), `internal_loans` (₹ lent to members now), `meetings_per_month`, `meetings_last_6_months`, `books_updated`, `repaying_on_time`, `updated_at` |
| `helper_profiles` | helper (`users.role = 'helper'`) | `user_id`, `kind` (`cyber_cafe` / `crp` / `bank_mitra` / `shg_leader` / `other`), `federation_id` (nullable), `added_by` |
| `helper_links` | helper ↔ applicant (person or group account) | `helper_id`, `applicant_id`, `status` (`pending` / `active` / `removed`), `method` (`otp` / `own_device`), `requested_at`, `consented_at`, `removed_at`, `removed_by` |
| `assisted_applications` | (application, person who acted for the applicant) | `application_id` (cascade), `applicant_id`, `actor_id`, `actor_kind` (`helper` / `group_leader`), `first_at`, `last_at` |

Group photos of books go in Phase 2's `income_documents` (`kind = 'photo'`, `photo_kind = 'shg_book'`) on the group's application.
The group's resolution is a Phase 3 `documents` row with the new kind `group_resolution`.

## Facts (appended to `profile/facts.ts`, never asked of a person)

`applicant_type` (`group`; persons don't have it), `group_kind`, `group_months_active`, `group_members`, `group_meets_regularly`,
`group_books_updated`, `group_internal_lending`. Saathi fills them from the group's records. For a group, the person-only questions
(`age`, `gender`, `social_category`, `is_minority`) are not asked; `gender = 'female'` is filled for a women-only group and `shg_member = true` for an SHG.

## Audit log

When someone acts for an applicant, every audit row written in that request has `actor_id` = the helper or leader,
`subject_id` = the applicant (or group account), and `details.actedAs` = `helper` or `group_leader`.
New actions: `helper.link-requested`, `helper.linked`, `helper.removed`, `acting.started`, `acting.stopped`, `group.created`,
`group.updated`, `group.member-consented`, `federation.helper-added`, `federation.added`, `federation.member-added`.
