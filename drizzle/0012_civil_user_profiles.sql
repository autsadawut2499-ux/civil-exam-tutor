CREATE TABLE IF NOT EXISTS "civil_user_profiles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "display_name" varchar(120) NOT NULL,
  "phone" varchar(10) NOT NULL,
  "pin_hash" varchar(255) NOT NULL,
  "address" text,
  "photo_data_url" text,
  "session_id" varchar(64) NOT NULL,
  "failed_pin_attempts" integer DEFAULT 0 NOT NULL,
  "locked_until" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "civil_user_profiles_phone_unique"
  ON "civil_user_profiles" ("phone");

CREATE UNIQUE INDEX IF NOT EXISTS "civil_user_profiles_session_id_unique"
  ON "civil_user_profiles" ("session_id");

ALTER TABLE "exam_applications"
  ADD COLUMN IF NOT EXISTS "profile_id" uuid;

CREATE INDEX IF NOT EXISTS "exam_applications_profile_id_idx"
  ON "exam_applications" ("profile_id");
