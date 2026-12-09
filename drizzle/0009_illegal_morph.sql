DELETE FROM "tutorial_videos";
--> statement-breakpoint
DROP INDEX "tutorial_videos_youtube_id";--> statement-breakpoint
ALTER TABLE "tutorial_videos" ADD COLUMN "agency_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "tutorial_videos" ADD CONSTRAINT "tutorial_videos_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "tutorial_videos_agency_youtube" ON "tutorial_videos" USING btree ("agency_id","youtube_video_id");