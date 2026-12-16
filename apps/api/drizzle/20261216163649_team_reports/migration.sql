CREATE TABLE "team_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"application_id" uuid NOT NULL,
	"agent" text NOT NULL,
	"status" text NOT NULL,
	"input_digest" text NOT NULL,
	"report" jsonb,
	"questions" jsonb DEFAULT '[]' NOT NULL,
	"conversation" jsonb DEFAULT '[]' NOT NULL,
	"error" text,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "team_reports_one_per_agent_idx" ON "team_reports" ("application_id","agent");--> statement-breakpoint
ALTER TABLE "team_reports" ADD CONSTRAINT "team_reports_application_id_applications_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE;