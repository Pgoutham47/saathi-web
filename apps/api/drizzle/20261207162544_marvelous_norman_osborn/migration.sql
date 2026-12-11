CREATE TABLE "assisted_applications" (
	"application_id" uuid,
	"applicant_id" uuid NOT NULL,
	"actor_id" uuid,
	"actor_kind" text NOT NULL,
	"first_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assisted_applications_pkey" PRIMARY KEY("application_id","actor_id")
);
--> statement-breakpoint
CREATE TABLE "federation_staff" (
	"user_id" uuid PRIMARY KEY,
	"federation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "federations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"code" text NOT NULL,
	"name" text NOT NULL,
	"district" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "group_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"group_id" uuid NOT NULL,
	"name" text NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"consented_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "group_records" (
	"group_id" uuid PRIMARY KEY,
	"savings" integer,
	"internal_loans" integer,
	"meetings_per_month" integer,
	"meetings_last_6_months" integer,
	"books_updated" boolean,
	"repaying_on_time" boolean,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"applicant_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"district" text,
	"area" text,
	"formed_on" text,
	"women_only" boolean DEFAULT true NOT NULL,
	"federation_id" uuid,
	"leader_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "helper_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"helper_id" uuid NOT NULL,
	"applicant_id" uuid NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"method" text,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"consented_at" timestamp with time zone,
	"removed_at" timestamp with time zone,
	"removed_by" uuid
);
--> statement-breakpoint
CREATE TABLE "helper_profiles" (
	"user_id" uuid PRIMARY KEY,
	"kind" text NOT NULL,
	"federation_id" uuid,
	"added_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "assisted_applications_actor_idx" ON "assisted_applications" ("actor_id");--> statement-breakpoint
CREATE UNIQUE INDEX "federations_code_key" ON "federations" ("code");--> statement-breakpoint
CREATE INDEX "group_members_group_idx" ON "group_members" ("group_id");--> statement-breakpoint
CREATE UNIQUE INDEX "groups_applicant_key" ON "groups" ("applicant_id");--> statement-breakpoint
CREATE INDEX "groups_leader_idx" ON "groups" ("leader_id");--> statement-breakpoint
CREATE INDEX "groups_federation_idx" ON "groups" ("federation_id");--> statement-breakpoint
CREATE UNIQUE INDEX "helper_links_one_live_idx" ON "helper_links" ("helper_id","applicant_id") WHERE "status" <> 'removed';--> statement-breakpoint
CREATE INDEX "helper_links_applicant_idx" ON "helper_links" ("applicant_id");--> statement-breakpoint
ALTER TABLE "assisted_applications" ADD CONSTRAINT "assisted_applications_application_id_applications_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "assisted_applications" ADD CONSTRAINT "assisted_applications_applicant_id_users_id_fkey" FOREIGN KEY ("applicant_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "assisted_applications" ADD CONSTRAINT "assisted_applications_actor_id_users_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "federation_staff" ADD CONSTRAINT "federation_staff_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "federation_staff" ADD CONSTRAINT "federation_staff_federation_id_federations_id_fkey" FOREIGN KEY ("federation_id") REFERENCES "federations"("id");--> statement-breakpoint
ALTER TABLE "group_members" ADD CONSTRAINT "group_members_group_id_groups_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "group_records" ADD CONSTRAINT "group_records_group_id_groups_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "groups" ADD CONSTRAINT "groups_applicant_id_users_id_fkey" FOREIGN KEY ("applicant_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "groups" ADD CONSTRAINT "groups_federation_id_federations_id_fkey" FOREIGN KEY ("federation_id") REFERENCES "federations"("id");--> statement-breakpoint
ALTER TABLE "groups" ADD CONSTRAINT "groups_leader_id_users_id_fkey" FOREIGN KEY ("leader_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "helper_links" ADD CONSTRAINT "helper_links_helper_id_users_id_fkey" FOREIGN KEY ("helper_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "helper_links" ADD CONSTRAINT "helper_links_applicant_id_users_id_fkey" FOREIGN KEY ("applicant_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "helper_links" ADD CONSTRAINT "helper_links_removed_by_users_id_fkey" FOREIGN KEY ("removed_by") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "helper_profiles" ADD CONSTRAINT "helper_profiles_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "helper_profiles" ADD CONSTRAINT "helper_profiles_federation_id_federations_id_fkey" FOREIGN KEY ("federation_id") REFERENCES "federations"("id");--> statement-breakpoint
ALTER TABLE "helper_profiles" ADD CONSTRAINT "helper_profiles_added_by_users_id_fkey" FOREIGN KEY ("added_by") REFERENCES "users"("id");