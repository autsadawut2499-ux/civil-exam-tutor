import "server-only";

import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "@/db";
import { civilNewsPosts } from "@/db/schema";
import { sanitizeExternalUrl } from "@/lib/applications-utils";
import type { NewsCategory, NewsPost, NewsStatusTag } from "@/types/news";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null));

const optionalIsoDate = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine((v) => !v || ISO_DATE_RE.test(v), {
    message: "รูปแบบวันที่ต้องเป็น YYYY-MM-DD",
  })
  .transform((v) => (v && v.length > 0 ? v : null));

const optionalExternalUrl = z
  .string()
  .trim()
  .max(2048)
  .optional()
  .nullable()
  .refine((v) => !v || sanitizeExternalUrl(v) !== null, {
    message: "ลิงก์ต้องขึ้นต้นด้วย http:// หรือ https:// เท่านั้น",
  })
  .transform((v) => (v ? sanitizeExternalUrl(v) : null));

export const createNewsPostSchema = z.object({
  title: z.string().trim().min(1, "กรุณาระบุหัวข้อข่าวหรือประกาศ").max(255),
  summary: optionalTrimmed(2000),
  category: z.enum(["pinned", "exam_schedule", "announcement"]).default("announcement"),
  isPinned: z.boolean().default(false),
  agencySlug: optionalTrimmed(64),
  publishedDate: optionalIsoDate,
  statusTag: z.enum(["none", "open", "closed", "updated"]).default("none"),
  driveUrl: optionalExternalUrl,
});

export const updateNewsPostSchema = z.object({
  title: z.string().trim().min(1, "กรุณาระบุหัวข้อข่าวหรือประกาศ").max(255).optional(),
  summary: optionalTrimmed(2000),
  category: z.enum(["pinned", "exam_schedule", "announcement"]).optional(),
  isPinned: z.boolean().optional(),
  agencySlug: optionalTrimmed(64),
  publishedDate: optionalIsoDate,
  statusTag: z.enum(["none", "open", "closed", "updated"]).optional(),
  driveUrl: optionalExternalUrl,
});

export const newsIdSchema = z.string().uuid("รหัสข่าวสารไม่ถูกต้อง");

let newsTableEnsured = false;

async function ensureCivilNewsPostsTable() {
  if (newsTableEnsured) {
    return;
  }
  const db = getDb();
  await db.execute(sql`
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
    )
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "civil_news_posts_pinned_date_idx"
      ON "civil_news_posts" ("is_pinned" DESC, "published_date" DESC, "created_at" DESC)
  `);
  newsTableEnsured = true;
}

function toDto(row: typeof civilNewsPosts.$inferSelect): NewsPost {
  const category: NewsCategory =
    row.category === "pinned" || row.category === "exam_schedule"
      ? row.category
      : "announcement";
  const statusTag: NewsStatusTag =
    row.statusTag === "open" ||
    row.statusTag === "closed" ||
    row.statusTag === "updated"
      ? row.statusTag
      : "none";

  return {
    id: row.id,
    title: row.title,
    summary: row.summary ?? null,
    category,
    isPinned: Boolean(row.isPinned || category === "pinned"),
    agencySlug: row.agencySlug ?? null,
    publishedDate: row.publishedDate ?? null,
    statusTag,
    driveUrl: sanitizeExternalUrl(row.driveUrl),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listNewsPosts(limit?: number): Promise<NewsPost[]> {
  await ensureCivilNewsPostsTable();
  const db = getDb();
  const query = db
    .select()
    .from(civilNewsPosts)
    .orderBy(
      desc(civilNewsPosts.isPinned),
      desc(civilNewsPosts.publishedDate),
      desc(civilNewsPosts.createdAt),
    );
  const rows =
    typeof limit === "number" && limit > 0
      ? await query.limit(limit)
      : await query;
  return rows.map(toDto);
}

export async function createNewsPost(
  input: z.infer<typeof createNewsPostSchema>,
  createdByProfileId: string | null,
): Promise<NewsPost> {
  await ensureCivilNewsPostsTable();
  const db = getDb();
  const todayIso = new Date().toISOString().slice(0, 10);
  const [inserted] = await db
    .insert(civilNewsPosts)
    .values({
      title: input.title,
      summary: input.summary ?? null,
      category: input.category,
      isPinned: input.isPinned || input.category === "pinned",
      agencySlug: input.agencySlug ?? null,
      publishedDate: input.publishedDate ?? todayIso,
      statusTag: input.statusTag,
      driveUrl: input.driveUrl ?? null,
      createdByProfileId,
    })
    .returning();
  return toDto(inserted);
}

export async function updateNewsPost(
  id: string,
  patch: z.infer<typeof updateNewsPostSchema>,
): Promise<NewsPost | null> {
  await ensureCivilNewsPostsTable();
  const db = getDb();

  const updateValues: Partial<typeof civilNewsPosts.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (patch.title !== undefined) updateValues.title = patch.title;
  if (patch.summary !== undefined) updateValues.summary = patch.summary;
  if (patch.category !== undefined) updateValues.category = patch.category;
  if (patch.isPinned !== undefined) updateValues.isPinned = patch.isPinned;
  if (patch.agencySlug !== undefined) updateValues.agencySlug = patch.agencySlug;
  if (patch.publishedDate !== undefined)
    updateValues.publishedDate = patch.publishedDate;
  if (patch.statusTag !== undefined) updateValues.statusTag = patch.statusTag;
  if (patch.driveUrl !== undefined) updateValues.driveUrl = patch.driveUrl;

  const [updated] = await db
    .update(civilNewsPosts)
    .set(updateValues)
    .where(eq(civilNewsPosts.id, id))
    .returning();
  return updated ? toDto(updated) : null;
}

export async function deleteNewsPost(id: string): Promise<boolean> {
  await ensureCivilNewsPostsTable();
  const db = getDb();
  const [deleted] = await db
    .delete(civilNewsPosts)
    .where(eq(civilNewsPosts.id, id))
    .returning({ id: civilNewsPosts.id });
  return Boolean(deleted);
}
