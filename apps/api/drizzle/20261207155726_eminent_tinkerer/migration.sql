CREATE TABLE "file_events" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "file_events_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"file_id" uuid NOT NULL,
	"application_id" uuid NOT NULL,
	"type" text NOT NULL,
	"actor_id" uuid,
	"actor_role" text NOT NULL,
	"request_id" uuid,
	"details" jsonb,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "file_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"file_id" uuid NOT NULL,
	"round" integer NOT NULL,
	"asked_by" uuid NOT NULL,
	"kind" text NOT NULL,
	"document_kind" text,
	"note" text,
	"status" text DEFAULT 'open' NOT NULL,
	"asked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"answered_at" timestamp with time zone,
	"reply_text" text,
	"reply_document_id" uuid
);
--> statement-breakpoint
CREATE TABLE "lending_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"application_id" uuid NOT NULL,
	"approval_id" uuid NOT NULL,
	"applicant_id" uuid NOT NULL,
	"organisation_id" uuid,
	"desk" text NOT NULL,
	"path" text NOT NULL,
	"scheme_id" text,
	"district" text,
	"status" text NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	"rejection_reason" text,
	"rejection_note" text,
	"loan_amount" integer,
	"loan_given_on" text,
	"subsidy_amount" integer,
	"subsidy_approved_on" text,
	"subsidy_released_on" text,
	"repayment_consent_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organisations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"kind" text NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"district" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "repayment_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"file_id" uuid NOT NULL,
	"months" integer NOT NULL,
	"outcome" text NOT NULL,
	"recorded_by" uuid NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "repayment_records_months" CHECK ("months" in (3, 6, 12))
);
--> statement-breakpoint
CREATE TABLE "routing_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"route_key" text NOT NULL,
	"district" text,
	"organisation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "staff_memberships" (
	"user_id" uuid PRIMARY KEY,
	"organisation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "file_events_file_idx" ON "file_events" ("file_id","id");--> statement-breakpoint
CREATE INDEX "file_events_type_at_idx" ON "file_events" ("type","at");--> statement-breakpoint
CREATE INDEX "file_requests_file_idx" ON "file_requests" ("file_id","round");--> statement-breakpoint
CREATE UNIQUE INDEX "lending_files_application_key" ON "lending_files" ("application_id");--> statement-breakpoint
CREATE INDEX "lending_files_organisation_idx" ON "lending_files" ("organisation_id","status");--> statement-breakpoint
CREATE INDEX "lending_files_applicant_idx" ON "lending_files" ("applicant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "organisations_code_key" ON "organisations" ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "repayment_records_file_months_key" ON "repayment_records" ("file_id","months");--> statement-breakpoint
CREATE UNIQUE INDEX "routing_rules_key_district_idx" ON "routing_rules" ("route_key",coalesce("district", '*'));--> statement-breakpoint
ALTER TABLE "file_events" ADD CONSTRAINT "file_events_file_id_lending_files_id_fkey" FOREIGN KEY ("file_id") REFERENCES "lending_files"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "file_requests" ADD CONSTRAINT "file_requests_file_id_lending_files_id_fkey" FOREIGN KEY ("file_id") REFERENCES "lending_files"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "file_requests" ADD CONSTRAINT "file_requests_asked_by_users_id_fkey" FOREIGN KEY ("asked_by") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "file_requests" ADD CONSTRAINT "file_requests_reply_document_id_documents_id_fkey" FOREIGN KEY ("reply_document_id") REFERENCES "documents"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "lending_files" ADD CONSTRAINT "lending_files_application_id_applications_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lending_files" ADD CONSTRAINT "lending_files_approval_id_application_approvals_id_fkey" FOREIGN KEY ("approval_id") REFERENCES "application_approvals"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lending_files" ADD CONSTRAINT "lending_files_applicant_id_users_id_fkey" FOREIGN KEY ("applicant_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "lending_files" ADD CONSTRAINT "lending_files_organisation_id_organisations_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id");--> statement-breakpoint
ALTER TABLE "repayment_records" ADD CONSTRAINT "repayment_records_file_id_lending_files_id_fkey" FOREIGN KEY ("file_id") REFERENCES "lending_files"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "repayment_records" ADD CONSTRAINT "repayment_records_recorded_by_users_id_fkey" FOREIGN KEY ("recorded_by") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "routing_rules" ADD CONSTRAINT "routing_rules_organisation_id_organisations_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id");--> statement-breakpoint
ALTER TABLE "staff_memberships" ADD CONSTRAINT "staff_memberships_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "staff_memberships" ADD CONSTRAINT "staff_memberships_organisation_id_organisations_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id");