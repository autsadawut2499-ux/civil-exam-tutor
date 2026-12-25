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

const statusEnum = z.enum([
  "open",
  "upcoming",
  "exam_date",
  "candidate_list",
  "study_guide",
  "closed",
  "updated",
  "none",
]);

export const createNewsPostSchema = z.object({
  title: optionalTrimmed(255),
  summary: optionalTrimmed(2000),
  category: z.enum(["pinned", "exam_schedule", "announcement"]).default("announcement"),
  isPinned: z.boolean().default(false),
  agencySlug: optionalTrimmed(64),
  agencyName: z.string().trim().min(1, "กรุณาระบุชื่อหน่วยงาน").max(255),
  position: z.string().trim().min(1, "กรุณาระบุตำแหน่ง").max(255),
  openings: optionalTrimmed(120),
  salary: optionalTrimmed(120),
  publishedDate: optionalIsoDate,
  openDate: optionalIsoDate,
  closeDate: optionalIsoDate,
  examDate: optionalIsoDate,
  examTopics: optionalTrimmed(2000),
  statusTag: statusEnum.default("open"),
  linkLabel: optionalTrimmed(120),
  driveUrl: optionalExternalUrl,
});

export const updateNewsPostSchema = z.object({
  title: optionalTrimmed(255),
  summary: optionalTrimmed(2000),
  category: z.enum(["pinned", "exam_schedule", "announcement"]).optional(),
  isPinned: z.boolean().optional(),
  agencySlug: optionalTrimmed(64),
  agencyName: z.string().trim().min(1, "กรุณาระบุชื่อหน่วยงาน").max(255).optional(),
  position: z.string().trim().min(1, "กรุณาระบุตำแหน่ง").max(255).optional(),
  openings: optionalTrimmed(120),
  salary: optionalTrimmed(120),
  publishedDate: optionalIsoDate,
  openDate: optionalIsoDate,
  closeDate: optionalIsoDate,
  examDate: optionalIsoDate,
  examTopics: optionalTrimmed(2000),
  statusTag: statusEnum.optional(),
  linkLabel: optionalTrimmed(120),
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
      "agency_name" varchar(255),
      "position" varchar(255),
      "openings" varchar(120),
      "published_date" varchar(20),
      "close_date" varchar(20),
      "exam_date" varchar(20),
      "exam_topics" text,
      "status_tag" varchar(32) DEFAULT 'open' NOT NULL,
      "link_label" varchar(120),
      "drive_url" text,
      "created_by_profile_id" uuid,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL
    )
  `);
  await db.execute(sql`
    ALTER TABLE "civil_news_posts"
      ADD COLUMN IF NOT EXISTS "agency_name" varchar(255),
      ADD COLUMN IF NOT EXISTS "position" varchar(255),
      ADD COLUMN IF NOT EXISTS "openings" varchar(120),
      ADD COLUMN IF NOT EXISTS "salary" varchar(120),
      ADD COLUMN IF NOT EXISTS "open_date" varchar(20),
      ADD COLUMN IF NOT EXISTS "close_date" varchar(20),
      ADD COLUMN IF NOT EXISTS "exam_date" varchar(20),
      ADD COLUMN IF NOT EXISTS "exam_topics" text,
      ADD COLUMN IF NOT EXISTS "link_label" varchar(120)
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
  const validStatuses = new Set<NewsStatusTag>([
    "open",
    "upcoming",
    "exam_date",
    "candidate_list",
    "study_guide",
    "closed",
    "updated",
    "none",
  ]);
  const statusTag: NewsStatusTag = validStatuses.has(
    row.statusTag as NewsStatusTag,
  )
    ? (row.statusTag as NewsStatusTag)
    : "open";

  return {
    id: row.id,
    title: row.title,
    summary: row.summary ?? null,
    category,
    isPinned: Boolean(row.isPinned || category === "pinned"),
    agencySlug: row.agencySlug ?? null,
    agencyName: row.agencyName ?? null,
    position: row.position ?? null,
    openings: row.openings ?? null,
    salary: row.salary ?? null,
    publishedDate: row.publishedDate ?? null,
    openDate: row.openDate ?? null,
    closeDate: row.closeDate ?? null,
    examDate: row.examDate ?? null,
    examTopics: row.examTopics ?? null,
    statusTag,
    linkLabel: row.linkLabel ?? null,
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
  const autoTitle =
    input.title ||
    `${input.agencyName} — ${input.position}${input.openings ? ` (${input.openings})` : ""}`.slice(
      0,
      255,
    );

  const [inserted] = await db
    .insert(civilNewsPosts)
    .values({
      title: autoTitle,
      summary: input.summary ?? input.examTopics ?? null,
      category:
        input.statusTag === "exam_date" || input.statusTag === "candidate_list"
          ? "exam_schedule"
          : input.isPinned
            ? "pinned"
            : input.category,
      isPinned: Boolean(input.isPinned),
      agencySlug: input.agencySlug ?? null,
      agencyName: input.agencyName,
      position: input.position,
      openings: input.openings ?? null,
      salary: input.salary ?? null,
      publishedDate: input.publishedDate ?? todayIso,
      openDate: input.openDate ?? null,
      closeDate: input.closeDate ?? null,
      examDate: input.examDate ?? null,
      examTopics: input.examTopics ?? null,
      statusTag: input.statusTag,
      linkLabel: input.linkLabel ?? "ดูประกาศ",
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
  if (patch.title !== undefined && patch.title) updateValues.title = patch.title;
  if (patch.summary !== undefined) updateValues.summary = patch.summary;
  if (patch.category !== undefined) updateValues.category = patch.category;
  if (patch.isPinned !== undefined) updateValues.isPinned = patch.isPinned;
  if (patch.agencySlug !== undefined) updateValues.agencySlug = patch.agencySlug;
  if (patch.agencyName !== undefined) updateValues.agencyName = patch.agencyName;
  if (patch.position !== undefined) updateValues.position = patch.position;
  if (patch.openings !== undefined) updateValues.openings = patch.openings;
  if (patch.salary !== undefined) updateValues.salary = patch.salary;
  if (patch.publishedDate !== undefined)
    updateValues.publishedDate = patch.publishedDate;
  if (patch.openDate !== undefined) updateValues.openDate = patch.openDate;
  if (patch.closeDate !== undefined) updateValues.closeDate = patch.closeDate;
  if (patch.examDate !== undefined) updateValues.examDate = patch.examDate;
  if (patch.examTopics !== undefined) updateValues.examTopics = patch.examTopics;
  if (patch.statusTag !== undefined) updateValues.statusTag = patch.statusTag;
  if (patch.linkLabel !== undefined) updateValues.linkLabel = patch.linkLabel;
  if (patch.driveUrl !== undefined) updateValues.driveUrl = patch.driveUrl;

  if (
    !updateValues.title &&
    (patch.agencyName !== undefined || patch.position !== undefined)
  ) {
    const [existing] = await db
      .select({
        agencyName: civilNewsPosts.agencyName,
        position: civilNewsPosts.position,
        openings: civilNewsPosts.openings,
      })
      .from(civilNewsPosts)
      .where(eq(civilNewsPosts.id, id))
      .limit(1);
    if (existing) {
      const ag = patch.agencyName ?? existing.agencyName ?? "";
      const pos = patch.position ?? existing.position ?? "";
      const op =
        patch.openings !== undefined ? patch.openings : existing.openings;
      if (ag || pos) {
        updateValues.title = `${ag}${ag && pos ? " — " : ""}${pos}${op ? ` (${op})` : ""}`.slice(
          0,
          255,
        );
      }
    }
  }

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
