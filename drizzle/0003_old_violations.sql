CREATE TYPE "public"."content_bank_group" AS ENUM('professional_trade', 'law_regulations', 'agency_specific');--> statement-breakpoint
CREATE TABLE "exam_guide_banks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(120) NOT NULL,
	"title" varchar(255) NOT NULL,
	"bank_group" "content_bank_group" NOT NULL,
	"agency_id" uuid,
	"source_file_name" varchar(255) NOT NULL,
	"source_path" text,
	"item_count" integer DEFAULT 0 NOT NULL,
	"payload" jsonb NOT NULL,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "exam_guide_banks" ADD CONSTRAINT "exam_guide_banks_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "exam_guide_banks_slug_unique" ON "exam_guide_banks" USING btree ("slug");