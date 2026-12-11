CREATE TABLE "income_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"application_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"photo_kind" text,
	"status" text NOT NULL,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size" integer NOT NULL,
	"sha256" text NOT NULL,
	"content" bytea NOT NULL,
	"format" text,
	"parsed" jsonb,
	"signature" jsonb,
	"passbook_last4" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "income_documents_application_idx" ON "income_documents" ("application_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "income_documents_same_file_idx" ON "income_documents" ("application_id","sha256");--> statement-breakpoint
ALTER TABLE "income_documents" ADD CONSTRAINT "income_documents_application_id_applications_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "income_documents" ADD CONSTRAINT "income_documents_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id");