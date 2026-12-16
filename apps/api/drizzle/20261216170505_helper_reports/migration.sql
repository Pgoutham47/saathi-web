CREATE TABLE "helper_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"reporter_id" uuid NOT NULL,
	"helper_id" uuid,
	"amount" integer,
	"note" text,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"checked_at" timestamp with time zone,
	"checked_by" uuid
);
--> statement-breakpoint
CREATE INDEX "helper_reports_status_idx" ON "helper_reports" ("status","created_at");--> statement-breakpoint
CREATE INDEX "helper_reports_reporter_idx" ON "helper_reports" ("reporter_id");--> statement-breakpoint
ALTER TABLE "helper_reports" ADD CONSTRAINT "helper_reports_reporter_id_users_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "helper_reports" ADD CONSTRAINT "helper_reports_helper_id_users_id_fkey" FOREIGN KEY ("helper_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "helper_reports" ADD CONSTRAINT "helper_reports_checked_by_users_id_fkey" FOREIGN KEY ("checked_by") REFERENCES "users"("id");