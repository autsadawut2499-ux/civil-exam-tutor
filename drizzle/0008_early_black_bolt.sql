CREATE TABLE "tutorial_videos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(255) NOT NULL,
	"category" varchar(120),
	"youtube_video_id" varchar(32) NOT NULL,
	"embed_url" varchar(512) NOT NULL,
	"source_input" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "tutorial_videos_youtube_id" ON "tutorial_videos" USING btree ("youtube_video_id");