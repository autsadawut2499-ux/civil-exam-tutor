CREATE TABLE IF NOT EXISTS "civil_news_posts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "title" varchar(255) NOT NULL,
  "summary" text,
  "category" varchar(32) DEFAULT 'announcement' NOT NULL,
  "is_pinned" boolean DEFAULT false NOT NULL,
  "agency_slug" varchar(64),
  "published_date" varchar(20),
  "status_tag" varchar(32) DEFAULT 'none' NOT NULL,
  "drive_url" text,
  "created_by_profile_id" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "civil_news_posts_pinned_date_idx"
  ON "civil_news_posts" ("is_pinned" DESC, "published_date" DESC, "created_at" DESC);
