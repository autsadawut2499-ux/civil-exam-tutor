CREATE TYPE "public"."agency_exam_guideline_status" AS ENUM('draft', 'published', 'archived');--> statement-breakpoint
CREATE TABLE "agency_exam_guideline_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agency_id" uuid NOT NULL,
	"revision_no" integer NOT NULL,
	"status" "agency_exam_guideline_status" DEFAULT 'draft' NOT NULL,
	"title" varchar(255) NOT NULL,
	"guidelines_markdown" text,
	"guidelines_payload" jsonb,
	"ai_system_prompt" text,
	"source_notes" text,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agency_exam_guideline_sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"revision_id" uuid NOT NULL,
	"section_key" varchar(80) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"title" varchar(255) NOT NULL,
	"body_markdown" text NOT NULL,
	"body_payload" jsonb,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agency_exam_guideline_revisions" ADD CONSTRAINT "agency_exam_guideline_revisions_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_exam_guideline_sections" ADD CONSTRAINT "agency_exam_guideline_sections_revision_id_agency_exam_guideline_revisions_id_fk" FOREIGN KEY ("revision_id") REFERENCES "public"."agency_exam_guideline_revisions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "agency_exam_guideline_revisions_agency_rev" ON "agency_exam_guideline_revisions" USING btree ("agency_id","revision_no");--> statement-breakpoint
CREATE UNIQUE INDEX "agency_exam_guideline_sections_rev_key" ON "agency_exam_guideline_sections" USING btree ("revision_id","section_key");