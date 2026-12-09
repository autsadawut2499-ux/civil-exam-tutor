CREATE TYPE "public"."exam_syllabus_category" AS ENUM('agency_info', 'civil_core', 'central_law', 'dept_law', 'dept_reg');--> statement-breakpoint
CREATE TYPE "public"."exam_syllabus_item_kind" AS ENUM('topic', 'subtopic', 'mission', 'legal_ref');--> statement-breakpoint
CREATE TABLE "exam_syllabus_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agency_id" uuid NOT NULL,
	"revision_id" uuid NOT NULL,
	"item_key" varchar(120) NOT NULL,
	"parent_item_key" varchar(120),
	"kind" "exam_syllabus_item_kind" DEFAULT 'topic' NOT NULL,
	"category" "exam_syllabus_category" NOT NULL,
	"syllabus_item_id" integer NOT NULL,
	"display_order" integer NOT NULL,
	"title" text NOT NULL,
	"detail_markdown" text,
	"legal_reference" text,
	"subtopics" jsonb,
	"weight" integer DEFAULT 10 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "exam_syllabus_item_id" uuid;--> statement-breakpoint
ALTER TABLE "wrong_question_items" ADD COLUMN "agency_id" uuid;--> statement-breakpoint
ALTER TABLE "exam_syllabus_items" ADD CONSTRAINT "exam_syllabus_items_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_syllabus_items" ADD CONSTRAINT "exam_syllabus_items_revision_id_agency_exam_guideline_revisions_id_fk" FOREIGN KEY ("revision_id") REFERENCES "public"."agency_exam_guideline_revisions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "exam_syllabus_items_rev_key" ON "exam_syllabus_items" USING btree ("revision_id","item_key");--> statement-breakpoint
CREATE UNIQUE INDEX "exam_syllabus_items_agency_rev_key" ON "exam_syllabus_items" USING btree ("agency_id","revision_id","item_key");--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_exam_syllabus_item_id_exam_syllabus_items_id_fk" FOREIGN KEY ("exam_syllabus_item_id") REFERENCES "public"."exam_syllabus_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wrong_question_items" ADD CONSTRAINT "wrong_question_items_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE set null ON UPDATE no action;