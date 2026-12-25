ALTER TABLE "civil_user_profiles"
  ADD COLUMN IF NOT EXISTS "role" varchar(32) DEFAULT 'user' NOT NULL;
