CREATE TABLE "curriculum_tracks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(80) NOT NULL,
	"title" varchar(255) NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "subjects" ADD COLUMN "track_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "subjects" ADD COLUMN "sort_order" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "curriculum_tracks_slug_unique" ON "curriculum_tracks" USING btree ("slug");--> statement-breakpoint
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_track_id_curriculum_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."curriculum_tracks"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "subjects_track_sort_unique" ON "subjects" USING btree ("track_id","sort_order");