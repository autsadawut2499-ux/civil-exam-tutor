CREATE TYPE "public"."agency_content_status" AS ENUM('vacant', 'draft', 'ready');--> statement-breakpoint
CREATE TYPE "public"."agency_regulation_slot_status" AS ENUM('vacant', 'draft', 'ready');--> statement-breakpoint
CREATE TABLE "agencies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(120) NOT NULL,
	"title" varchar(255) NOT NULL,
	"group_label" varchar(120),
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agency_exam_positions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agency_id" uuid NOT NULL,
	"position_slug" varchar(80) NOT NULL,
	"position_title" varchar(255) NOT NULL,
	"content_status" "agency_content_status" DEFAULT 'vacant' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agency_regulation_slots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agency_id" uuid NOT NULL,
	"slot_key" varchar(80) NOT NULL,
	"title" varchar(255) NOT NULL,
	"description" text,
	"payload" jsonb,
	"source_document_id" uuid,
	"status" "agency_regulation_slot_status" DEFAULT 'vacant' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "exam_attempts" ADD COLUMN "agency_id" uuid;--> statement-breakpoint
ALTER TABLE "question_sets" ADD COLUMN "agency_id" uuid;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "agency_id" uuid;--> statement-breakpoint
ALTER TABLE "source_documents" ADD COLUMN "agency_id" uuid;--> statement-breakpoint
ALTER TABLE "agency_exam_positions" ADD CONSTRAINT "agency_exam_positions_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_regulation_slots" ADD CONSTRAINT "agency_regulation_slots_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "agencies_slug_unique" ON "agencies" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "agency_exam_positions_agency_position" ON "agency_exam_positions" USING btree ("agency_id","position_slug");--> statement-breakpoint
CREATE UNIQUE INDEX "agency_regulation_slots_agency_key" ON "agency_regulation_slots" USING btree ("agency_id","slot_key");--> statement-breakpoint
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_sets" ADD CONSTRAINT "question_sets_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_documents" ADD CONSTRAINT "source_documents_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE set null ON UPDATE no action;