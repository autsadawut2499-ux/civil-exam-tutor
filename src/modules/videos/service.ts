import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { agencies, tutorialVideos } from "@/db/schema";
import { getAgencyBySlugOrThrow } from "@/modules/exam-guidelines/store";

import { parseYouTubeInput } from "./youtube";

export async function listPublishedVideosForAgency(slug: string) {
  const db = getDb();
  const agency = await getAgencyBySlugOrThrow(db, slug);
  const rows = await db
    .select({
      id: tutorialVideos.id,
      title: tutorialVideos.title,
      category: tutorialVideos.category,
      youtubeVideoId: tutorialVideos.youtubeVideoId,
      embedUrl: tutorialVideos.embedUrl,
      sortOrder: tutorialVideos.sortOrder,
      createdAt: tutorialVideos.createdAt,
      agencyId: tutorialVideos.agencyId,
    })
    .from(tutorialVideos)
    .where(
      and(
        eq(tutorialVideos.agencyId, agency.id),
        eq(tutorialVideos.isPublished, true),
      ),
    )
    .orderBy(asc(tutorialVideos.sortOrder), desc(tutorialVideos.createdAt));

  return rows.map((r) => ({
    ...r,
    agencySlug: agency.slug,
    agencyName: agency.title,
    agencyTitle: agency.title,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function listAllVideosAdmin() {
  const db = getDb();
  return db
    .select({
      id: tutorialVideos.id,
      title: tutorialVideos.title,
      category: tutorialVideos.category,
      youtubeVideoId: tutorialVideos.youtubeVideoId,
      embedUrl: tutorialVideos.embedUrl,
      sourceInput: tutorialVideos.sourceInput,
      sortOrder: tutorialVideos.sortOrder,
      isPublished: tutorialVideos.isPublished,
      createdAt: tutorialVideos.createdAt,
      agencyId: tutorialVideos.agencyId,
      agencySlug: agencies.slug,
      agencyTitle: agencies.title,
    })
    .from(tutorialVideos)
    .innerJoin(agencies, eq(tutorialVideos.agencyId, agencies.id))
    .orderBy(asc(agencies.sortOrder), asc(tutorialVideos.sortOrder), desc(tutorialVideos.createdAt));
}

export async function createTutorialVideo(input: {
  agencySlug: string;
  title: string;
  category?: string | null;
  youtubeInput: string;
  sortOrder?: number;
}) {
  const parsed = parseYouTubeInput(input.youtubeInput);
  if (!parsed) {
    throw new Error("ลิงก์ YouTube ไม่ถูกต้อง");
  }
  const db = getDb();
  const agency = await getAgencyBySlugOrThrow(db, input.agencySlug);

  let sortOrder = input.sortOrder;
  if (sortOrder == null) {
    const existing = await db
      .select({ sortOrder: tutorialVideos.sortOrder })
      .from(tutorialVideos)
      .where(eq(tutorialVideos.agencyId, agency.id))
      .orderBy(desc(tutorialVideos.sortOrder))
      .limit(1);
    sortOrder = (existing[0]?.sortOrder ?? -1) + 1;
  }

  try {
    const [row] = await db
      .insert(tutorialVideos)
      .values({
        agencyId: agency.id,
        title: input.title.trim(),
        category: input.category?.trim() || null,
        youtubeVideoId: parsed.videoId,
        embedUrl: parsed.embedUrl,
        sourceInput: input.youtubeInput.trim(),
        sortOrder,
      })
      .returning();
    return row;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/unique|duplicate/i.test(message)) {
      throw new Error(
        `คลิปนี้มีในหน่วยงานนี้อยู่แล้ว (YouTube ID: ${parsed.videoId})`,
      );
    }
    throw error;
  }
}

/** เพิ่มหลายคลิปในหน่วยงานเดียว — ไม่ลบ/ทับคลิปเดิม */
export async function createTutorialVideosBatch(input: {
  agencySlug: string;
  videos: Array<{
    title: string;
    category?: string | null;
    youtubeInput: string;
  }>;
}) {
  if (!input.videos.length) {
    throw new Error("ไม่มีคลิปที่จะบันทึก");
  }

  const db = getDb();
  const agency = await getAgencyBySlugOrThrow(db, input.agencySlug);
  const existing = await db
    .select({ sortOrder: tutorialVideos.sortOrder })
    .from(tutorialVideos)
    .where(eq(tutorialVideos.agencyId, agency.id))
    .orderBy(desc(tutorialVideos.sortOrder))
    .limit(1);
  let nextOrder = (existing[0]?.sortOrder ?? -1) + 1;

  const created = [];
  const errors: string[] = [];

  for (const [index, item] of input.videos.entries()) {
    try {
      const row = await createTutorialVideo({
        agencySlug: input.agencySlug,
        title: item.title,
        category: item.category,
        youtubeInput: item.youtubeInput,
        sortOrder: nextOrder,
      });
      created.push(row);
      nextOrder += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : "บันทึกไม่สำเร็จ";
      errors.push(`แถว ${index + 1}: ${message}`);
    }
  }

  if (created.length === 0) {
    throw new Error(errors.join(" · ") || "บันทึกไม่สำเร็จ");
  }

  return { created, errors };
}

export async function deleteTutorialVideo(id: string) {
  const db = getDb();
  await db.delete(tutorialVideos).where(eq(tutorialVideos.id, id));
  return { ok: true };
}

export async function setTutorialVideoPublished(
  id: string,
  isPublished: boolean,
) {
  const db = getDb();
  const [row] = await db
    .update(tutorialVideos)
    .set({ isPublished, updatedAt: new Date() })
    .where(eq(tutorialVideos.id, id))
    .returning();
  return row;
}