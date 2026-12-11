CREATE TABLE "bank_offers" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "bank_offers_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"file_id" uuid NOT NULL,
	"terms" jsonb NOT NULL,
	"slow_month" jsonb,
	"offered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"accepted" boolean,
	"responded_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "bank_offers_file_idx" ON "bank_offers" ("file_id","id");--> statement-breakpoint
ALTER TABLE "bank_offers" ADD CONSTRAINT "bank_offers_file_id_lending_files_id_fkey" FOREIGN KEY ("file_id") REFERENCES "lending_files"("id") ON DELETE CASCADE;