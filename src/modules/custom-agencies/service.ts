import "server-only";

import { randomBytes } from "node:crypto";
import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "@/db";
import { agencies, civilCustomAgencies } from "@/db/schema";
import { sanitizeExternalUrl } from "@/lib/applications-utils";
import type { AgencySyllabusItem } from "@/modules/exam-guidelines/syllabus";
import type { CustomAgency } from "@/types/custom-agency";

const MAX_IMAGE_DATA_URL_LEN = 450_000;

function sanitizeCardImage(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= MAX_IMAGE_DATA_URL_LEN ? trimmed : null;
  }
  return sanitizeExternalUrl(trimmed);
}

const optionalCardImage = z
  .string()
  .nullable()
  .optional()
  .refine(
    (v) => !v || !v.trim() || sanitizeCardImage(v) !== null,
    {
      message:
        "รูปภาพการ์ดต้องเป็นไฟล์ JPG/PNG/WebP หรือลิงก์ http:// / https:// เท่านั้น",
    },
  )
  .transform((v) => (v && v.trim() ? sanitizeCardImage(v) : null));

export const createCustomAgencySchema = z.object({
  title: z.string().trim().min(1, "กรุณาระบุชื่อการ์ด / ชื่อหน่วยงาน").max(255),
  imageDataUrl: optionalCardImage,
  examTopics: z
    .string()
    .trim()
    .min(1, "กรุณาระบุแนวข้อสอบ / หัวข้อสอบอย่างน้อย 1 หัวข้อ")
    .max(8000),
  accent: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional()
    .default("#1d4ed8"),
});

export const updateCustomAgencySchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "กรุณาระบุชื่อการ์ด / ชื่อหน่วยงาน")
    .max(255)
    .optional(),
  imageDataUrl: optionalCardImage,
  examTopics: z
    .string()
    .trim()
    .min(1, "กรุณาระบุแนวข้อสอบ / หัวข้อสอบ")
    .max(8000)
    .optional(),
  accent: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
});

export const customAgencyIdSchema = z.string().uuid("รหัสหน่วยงานไม่ถูกต้อง");

let customAgenciesTableEnsured = false;

export async function ensureCustomAgenciesTable() {
  if (customAgenciesTableEnsured) {
    return;
  }
  const db = getDb();
  await db.execute(sql`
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
    )
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "civil_custom_agencies_slug_unique"
      ON "civil_custom_agencies" ("slug")
  `);
  customAgenciesTableEnsured = true;
}

function toDto(row: typeof civilCustomAgencies.$inferSelect): CustomAgency {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    imageDataUrl: row.imageDataUrl ?? null,
    examTopics: row.examTopics,
    accent: row.accent,
    isPublished: row.isPublished,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function makeSlug(title: string): string {
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const suffix = randomBytes(4).toString("hex");
  return ascii ? `custom-${ascii}-${suffix}` : `custom-${suffix}`;
}

/** แปลงข้อความแนวข้อสอบหลายบรรทัดเป็น AgencySyllabusItem[] สำหรับหน้า /exam และ AI ออกข้อสอบ */
export function parseCustomAgencyTopics(
  examTopics: string,
): AgencySyllabusItem[] {
  const lines = examTopics
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-•*\d.)\s]+/, "").trim())
    .filter((line) => line.length > 0);

  const effectiveLines =
    lines.length > 0 ? lines : [examTopics.trim() || "ความรู้เฉพาะตำแหน่งนายช่างโยธา"];

  return effectiveLines.map((line, index) => ({
    syllabus_item_id: index + 1,
    kind: "topic",
    category: index === 0 ? "agency_info" : "civil_core",
    category_label:
      index === 0 ? "ความรู้เกี่ยวกับหน่วยงาน" : "ความรู้เฉพาะตำแหน่งนายช่างโยธา",
    group: index === 0 ? "หน่วยงาน" : "ช่างโยธา",
    title: line,
    subtopics: [],
    key_terms: [],
    source_section: "custom_agency",
  }));
}

/** ซิงก์ชื่อหน่วยงานเข้าตาราง agencies เดิม (ถ้ามีตารางนั้นอยู่บน Neon) เพื่อให้ foreign key ของการสร้างข้อสอบทำงานได้ครบ */
export async function syncCustomAgencyToCoreAgenciesTable(item: {
  slug: string;
  title: string;
  examTopics: string;
}): Promise<typeof agencies.$inferSelect | null> {
  try {
    const db = getDb();
    const [existing] = await db
      .select()
      .from(agencies)
      .where(eq(agencies.slug, item.slug))
      .limit(1);
    if (existing) {
      if (existing.title !== item.title) {
        const [updated] = await db
          .update(agencies)
          .set({ title: item.title })
          .where(eq(agencies.id, existing.id))
          .returning();
        return updated ?? existing;
      }
      return existing;
    }
    const [created] = await db
      .insert(agencies)
      .values({
        slug: item.slug,
        title: item.title,
        groupLabel: "หน่วยงานที่แอดมินเพิ่มเอง",
        isActive: true,
      })
      .returning();
    return created ?? null;
  } catch {
    return null;
  }
}

export async function listCustomAgencies(): Promise<CustomAgency[]> {
  await ensureCustomAgenciesTable();
  const db = getDb();
  const rows = await db
    .select()
    .from(civilCustomAgencies)
    .orderBy(desc(civilCustomAgencies.createdAt));
  return rows.map(toDto);
}

export async function getCustomAgencyBySlug(
  slug: string,
): Promise<CustomAgency | null> {
  await ensureCustomAgenciesTable();
  const db = getDb();
  const [row] = await db
    .select()
    .from(civilCustomAgencies)
    .where(eq(civilCustomAgencies.slug, slug))
    .limit(1);
  return row ? toDto(row) : null;
}

export async function createCustomAgency(
  input: z.infer<typeof createCustomAgencySchema>,
): Promise<CustomAgency> {
  await ensureCustomAgenciesTable();
  const db = getDb();
  const slug = makeSlug(input.title);
  const [created] = await db
    .insert(civilCustomAgencies)
    .values({
      slug,
      title: input.title,
      imageDataUrl: input.imageDataUrl ?? null,
      examTopics: input.examTopics,
      accent: input.accent ?? "#1d4ed8",
      isPublished: true,
    })
    .returning();

  await syncCustomAgencyToCoreAgenciesTable({
    slug: created.slug,
    title: created.title,
    examTopics: created.examTopics,
  });

  return toDto(created);
}

export async function updateCustomAgency(
  id: string,
  patch: z.infer<typeof updateCustomAgencySchema>,
): Promise<CustomAgency | null> {
  await ensureCustomAgenciesTable();
  const db = getDb();
  const updateValues: Partial<typeof civilCustomAgencies.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (patch.title !== undefined) updateValues.title = patch.title;
  if (patch.imageDataUrl !== undefined)
    updateValues.imageDataUrl = patch.imageDataUrl;
  if (patch.examTopics !== undefined) updateValues.examTopics = patch.examTopics;
  if (patch.accent !== undefined) updateValues.accent = patch.accent;

  const [updated] = await db
    .update(civilCustomAgencies)
    .set(updateValues)
    .where(eq(civilCustomAgencies.id, id))
    .returning();

  if (!updated) {
    return null;
  }

  await syncCustomAgencyToCoreAgenciesTable({
    slug: updated.slug,
    title: updated.title,
    examTopics: updated.examTopics,
  });

  return toDto(updated);
}

export async function deleteCustomAgency(id: string): Promise<boolean> {
  await ensureCustomAgenciesTable();
  const db = getDb();
  const deleted = await db
    .delete(civilCustomAgencies)
    .where(eq(civilCustomAgencies.id, id))
    .returning({ id: civilCustomAgencies.id });
  return deleted.length > 0;
}
