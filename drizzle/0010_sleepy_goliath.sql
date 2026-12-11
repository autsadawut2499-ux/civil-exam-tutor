ALTER TABLE "users" ADD COLUMN "phone" varchar(10);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "pin_hash" varchar(255);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "display_name" varchar(120);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "session_id" varchar(64);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "failed_pin_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "locked_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "users_phone_unique" ON "users" USING btree ("phone");--> statement-breakpoint
CREATE UNIQUE INDEX "users_session_id_unique" ON "users" USING btree ("session_id");