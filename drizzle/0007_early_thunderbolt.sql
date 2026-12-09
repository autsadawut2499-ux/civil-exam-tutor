CREATE TABLE "user_question_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"anonymous_session_id" varchar(64) NOT NULL,
	"attempt_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"agency_id" uuid,
	"department_code" varchar(120),
	"syllabus_item_id" integer,
	"category" "exam_syllabus_category",
	"selected_key" varchar(8),
	"is_correct" boolean NOT NULL,
	"time_spent_sec" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_question_mastery" (
	"anonymous_session_id" varchar(64) NOT NULL,
	"question_id" uuid NOT NULL,
	"agency_id" uuid,
	"department_code" varchar(120),
	"syllabus_item_id" integer,
	"category" "exam_syllabus_category",
	"attempt_count" integer DEFAULT 0 NOT NULL,
	"correct_count" integer DEFAULT 0 NOT NULL,
	"consecutive_correct" integer DEFAULT 0 NOT NULL,
	"needs_retry" boolean DEFAULT true NOT NULL,
	"total_time_spent_sec" integer DEFAULT 0 NOT NULL,
	"last_is_correct" boolean,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attempt_answers" ADD COLUMN "time_spent_sec" integer;--> statement-breakpoint
ALTER TABLE "attempt_answers" ADD COLUMN "syllabus_item_id" integer;--> statement-breakpoint
ALTER TABLE "attempt_answers" ADD COLUMN "category" "exam_syllabus_category";--> statement-breakpoint
ALTER TABLE "wrong_question_items" ADD COLUMN "needs_retry" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "wrong_question_items" ADD COLUMN "correct_streak" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "wrong_question_items" ADD COLUMN "syllabus_item_id" integer;--> statement-breakpoint
ALTER TABLE "wrong_question_items" ADD COLUMN "category" "exam_syllabus_category";--> statement-breakpoint
ALTER TABLE "user_question_attempts" ADD CONSTRAINT "user_question_attempts_attempt_id_exam_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."exam_attempts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_question_attempts" ADD CONSTRAINT "user_question_attempts_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_question_attempts" ADD CONSTRAINT "user_question_attempts_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_question_mastery" ADD CONSTRAINT "user_question_mastery_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_question_mastery" ADD CONSTRAINT "user_question_mastery_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "user_question_attempts_attempt_question" ON "user_question_attempts" USING btree ("attempt_id","question_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_question_mastery_session_question" ON "user_question_mastery" USING btree ("anonymous_session_id","question_id");