ALTER TABLE "group_members" ADD COLUMN "consent_phone_tag" text;--> statement-breakpoint
ALTER TABLE "group_members" ADD COLUMN "consent_phone_last4" text;--> statement-breakpoint
CREATE UNIQUE INDEX "group_members_consent_phone_idx" ON "group_members" ("consent_phone_tag");