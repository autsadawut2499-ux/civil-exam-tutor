import "server-only";

import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "@/db";
import { examApplications } from "@/db/schema";
import { sanitizeExternalUrl } from "@/lib/applications-utils";
import type {
  ApplicationStatus,
  ExamApplication,
  ExamResultStatus,
} from "@/types/application";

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

export const createExamApplicationSchema = z.object({
  agencyName: z.string().trim().min(1, "กรุณาระบุชื่อหน่วยงาน").max(255),
  position: z.string().trim().min(1, "กรุณาระบุตำแหน่ง").max(255),
  documentUrl: optionalExternalUrl,
  announcementUrl: optionalExternalUrl,
  salary: optionalTrimmed(120),
  openings: optionalTrimmed(120),
  openDate: optionalIsoDate,
  closeDate: optionalIsoDate,
  applicationStatus: z.enum(["applied", "not_applied"]).default("not_applied"),
  announcementListDate: optionalTrimmed(64),
  eligibleListUrl: optionalExternalUrl,
  writtenExamDate: optionalTrimmed(64),
  interviewDate: optionalTrimmed(64),
  examLocation: optionalTrimmed(500),
  examStatus: z.enum(["pending", "passed", "failed"]).default("pending"),
  examMapUrl: optionalExternalUrl,
  notes: optionalTrimmed(2000),
});

export const updateExamApplicationSchema = createExamApplicationSchema.partial();

export const uuidParamSchema = z.string().uuid("รหัสรายการไม่ถูกต้อง");

let tableEnsured = false;

async function ensureExamApplicationsTable() {
  if (tableEnsured) {
    return;
  }
  const db = getDb();
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "exam_applications" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "agency_name" varchar(255) NOT NULL,
      "position" varchar(255) NOT NULL,
      "document_url" text,
      "announcement_url" text,
      "salary" varchar(120),
      "openings" varchar(120),
      "open_date" varchar(20),
      "close_date" varchar(20),
      "application_status" varchar(32) DEFAULT 'not_applied' NOT NULL,
      "announcement_list_date" varchar(64),
      "eligible_list_url" text,
      "written_exam_date" varchar(64),
      "interview_date" varchar(64),
      "exam_location" text,
      "exam_status" varchar(32) DEFAULT 'pending' NOT NULL,
      "exam_map_url" text,
      "notes" text,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL
    )
  `);
  await db.execute(sql`
    ALTER TABLE "exam_applications"
      ADD COLUMN IF NOT EXISTS "profile_id" uuid
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "exam_applications_profile_id_idx"
      ON "exam_applications" ("profile_id")
  `);
  tableEnsured = true;
}

function toDto(row: typeof examApplications.$inferSelect): ExamApplication {
  const applicationStatus: ApplicationStatus =
    row.applicationStatus === "applied" ? "applied" : "not_applied";
  const examStatus: ExamResultStatus =
    row.examStatus === "passed" || row.examStatus === "failed"
      ? row.examStatus
      : "pending";

  return {
    id: row.id,
    agencyName: row.agencyName,
    position: row.position,
    documentUrl: sanitizeExternalUrl(row.documentUrl),
    announcementUrl: sanitizeExternalUrl(row.announcementUrl),
    salary: row.salary ?? null,
    openings: row.openings ?? null,
    openDate: row.openDate ?? null,
    closeDate: row.closeDate ?? null,
    applicationStatus,
    announcementListDate: row.announcementListDate ?? null,
    eligibleListUrl: sanitizeExternalUrl(row.eligibleListUrl),
    writtenExamDate: row.writtenExamDate ?? null,
    interviewDate: row.interviewDate ?? null,
    examLocation: row.examLocation ?? null,
    examStatus,
    examMapUrl: sanitizeExternalUrl(row.examMapUrl),
    notes: row.notes ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listExamApplications(
  profileId: string,
): Promise<ExamApplication[]> {
  await ensureExamApplicationsTable();
  const db = getDb();
  const rows = await db
    .select()
    .from(examApplications)
    .where(eq(examApplications.profileId, profileId))
    .orderBy(desc(examApplications.createdAt));
  return rows.map(toDto);
}

export async function createExamApplication(
  profileId: string,
  input: z.infer<typeof createExamApplicationSchema>,
): Promise<ExamApplication> {
  await ensureExamApplicationsTable();
  const db = getDb();
  const [inserted] = await db
    .insert(examApplications)
    .values({
      profileId,
      agencyName: input.agencyName,
      position: input.position,
      documentUrl: input.documentUrl,
      announcementUrl: input.announcementUrl,
      salary: input.salary,
      openings: input.openings,
      openDate: input.openDate,
      closeDate: input.closeDate,
      applicationStatus: input.applicationStatus,
      announcementListDate: input.announcementListDate,
      eligibleListUrl: input.eligibleListUrl,
      writtenExamDate: input.writtenExamDate,
      interviewDate: input.interviewDate,
      examLocation: input.examLocation,
      examStatus: input.examStatus,
      examMapUrl: input.examMapUrl,
      notes: input.notes,
    })
    .returning();
  return toDto(inserted);
}

export async function updateExamApplication(
  profileId: string,
  id: string,
  patch: z.infer<typeof updateExamApplicationSchema>,
): Promise<ExamApplication | null> {
  await ensureExamApplicationsTable();
  const db = getDb();

  const updateValues: Partial<typeof examApplications.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (patch.agencyName !== undefined) updateValues.agencyName = patch.agencyName;
  if (patch.position !== undefined) updateValues.position = patch.position;
  if (patch.documentUrl !== undefined) updateValues.documentUrl = patch.documentUrl;
  if (patch.announcementUrl !== undefined)
    updateValues.announcementUrl = patch.announcementUrl;
  if (patch.salary !== undefined) updateValues.salary = patch.salary;
  if (patch.openings !== undefined) updateValues.openings = patch.openings;
  if (patch.openDate !== undefined) updateValues.openDate = patch.openDate;
  if (patch.closeDate !== undefined) updateValues.closeDate = patch.closeDate;
  if (patch.applicationStatus !== undefined)
    updateValues.applicationStatus = patch.applicationStatus;
  if (patch.announcementListDate !== undefined)
    updateValues.announcementListDate = patch.announcementListDate;
  if (patch.eligibleListUrl !== undefined)
    updateValues.eligibleListUrl = patch.eligibleListUrl;
  if (patch.writtenExamDate !== undefined)
    updateValues.writtenExamDate = patch.writtenExamDate;
  if (patch.interviewDate !== undefined)
    updateValues.interviewDate = patch.interviewDate;
  if (patch.examLocation !== undefined)
    updateValues.examLocation = patch.examLocation;
  if (patch.examStatus !== undefined) updateValues.examStatus = patch.examStatus;
  if (patch.examMapUrl !== undefined) updateValues.examMapUrl = patch.examMapUrl;
  if (patch.notes !== undefined) updateValues.notes = patch.notes;

  const [updated] = await db
    .update(examApplications)
    .set(updateValues)
    .where(
      and(
        eq(examApplications.id, id),
        eq(examApplications.profileId, profileId),
      ),
    )
    .returning();

  return updated ? toDto(updated) : null;
}

export async function deleteExamApplication(
  profileId: string,
  id: string,
): Promise<boolean> {
  await ensureExamApplicationsTable();
  const db = getDb();
  const [deleted] = await db
    .delete(examApplications)
    .where(
      and(
        eq(examApplications.id, id),
        eq(examApplications.profileId, profileId),
      ),
    )
    .returning({ id: examApplications.id });
  return Boolean(deleted);
}
