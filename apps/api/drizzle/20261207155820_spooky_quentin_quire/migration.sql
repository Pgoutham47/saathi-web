CREATE TABLE "agent_alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"application_id" uuid NOT NULL,
	"task_id" uuid NOT NULL,
	"audience" text NOT NULL,
	"reason" text NOT NULL,
	"waiting_on" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "agent_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"application_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"key" text NOT NULL,
	"waiting_on" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"step" text DEFAULT 'open' NOT NULL,
	"detail" jsonb DEFAULT '{}' NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"progress_at" timestamp with time zone NOT NULL,
	"step_at" timestamp with time zone NOT NULL,
	"done_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "sms_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"application_id" uuid NOT NULL,
	"task_id" uuid,
	"dedupe_key" text NOT NULL,
	"template" text NOT NULL,
	"language" text NOT NULL,
	"text" text NOT NULL,
	"status" text NOT NULL,
	"driver" text NOT NULL,
	"provider_ref" text,
	"created_at" timestamp with time zone NOT NULL,
	"sent_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX "agent_alerts_task_audience_idx" ON "agent_alerts" ("task_id","audience");--> statement-breakpoint
CREATE INDEX "agent_alerts_open_idx" ON "agent_alerts" ("audience","resolved_at");--> statement-breakpoint
CREATE UNIQUE INDEX "agent_tasks_one_open_idx" ON "agent_tasks" ("application_id","key") WHERE "status" = 'open';--> statement-breakpoint
CREATE INDEX "agent_tasks_status_idx" ON "agent_tasks" ("status","kind");--> statement-breakpoint
CREATE UNIQUE INDEX "sms_messages_dedupe_idx" ON "sms_messages" ("dedupe_key") WHERE "status" <> 'failed';--> statement-breakpoint
CREATE INDEX "sms_messages_user_idx" ON "sms_messages" ("user_id","created_at");--> statement-breakpoint
ALTER TABLE "agent_alerts" ADD CONSTRAINT "agent_alerts_application_id_applications_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "agent_alerts" ADD CONSTRAINT "agent_alerts_task_id_agent_tasks_id_fkey" FOREIGN KEY ("task_id") REFERENCES "agent_tasks"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "agent_tasks" ADD CONSTRAINT "agent_tasks_application_id_applications_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sms_messages" ADD CONSTRAINT "sms_messages_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "sms_messages" ADD CONSTRAINT "sms_messages_application_id_applications_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sms_messages" ADD CONSTRAINT "sms_messages_task_id_agent_tasks_id_fkey" FOREIGN KEY ("task_id") REFERENCES "agent_tasks"("id") ON DELETE CASCADE;