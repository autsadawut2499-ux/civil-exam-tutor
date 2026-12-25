ALTER TABLE "civil_news_posts"
  ADD COLUMN IF NOT EXISTS "agency_name" varchar(255),
  ADD COLUMN IF NOT EXISTS "position" varchar(255),
  ADD COLUMN IF NOT EXISTS "openings" varchar(120),
  ADD COLUMN IF NOT EXISTS "salary" varchar(120),
  ADD COLUMN IF NOT EXISTS "open_date" varchar(20),
  ADD COLUMN IF NOT EXISTS "close_date" varchar(20),
  ADD COLUMN IF NOT EXISTS "exam_date" varchar(20),
  ADD COLUMN IF NOT EXISTS "exam_topics" text,
  ADD COLUMN IF NOT EXISTS "link_label" varchar(120);
