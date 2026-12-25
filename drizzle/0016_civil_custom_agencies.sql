CREATE TABLE IF NOT EXISTS "civil_custom_agencies" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(96) NOT NULL,
  "title" varchar(255) NOT NULL,
  "image_data_url" text,
  "exam_topics" text NOT NULL,
  "accent" varchar(24) DEFAULT '#1d4ed8' NOT NULL,
  "is_published" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "civil_custom_agencies_slug_unique"
  ON "civil_custom_agencies" ("slug");
