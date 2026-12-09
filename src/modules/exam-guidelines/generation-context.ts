import "server-only";

import { getDb } from "@/db";
import { getAgencySyllabusFromDb } from "@/modules/exam-syllabus/service";

import { getAgencyExamGuidelineStatus } from "./service";
import {
  buildAgencySyllabusItems,
  syllabusItemsFromGuidelineRevision,
  type AgencySyllabusItem,
} from "./syllabus";

export type AgencyExamGenerationContext = {
  departmentCode: string;
  departmentName: string;
  syllabusItems: AgencySyllabusItem[];
  aiSystemPrompt: string | null;
  guidelineRevisionId: string;
  guidelineRevisionNo: number;
};

export type AgencyGenerationFilter = {
  categories?: string[];
  syllabusItemIds?: number[];
  retryTopics?: Array<number | string>;
};

export async function loadAgencyExamGenerationContext(
  agencySlug: string,
  filter?: AgencyGenerationFilter,
): Promise<AgencyExamGenerationContext> {
  const status = await getAgencyExamGuidelineStatus(agencySlug);
  const published = status.published;
  if (!published) {
    throw new Error(
      `กรม ${status.agency.title} (${agencySlug}) ยังไม่มีแนวทางสถานะ published — ป้อนแนวทางก่อนสร้างข้อสอบ`,
    );
  }

  const retryIds = (filter?.retryTopics ?? [])
    .map((t) => (typeof t === "number" ? t : Number.parseInt(t, 10)))
    .filter((n) => Number.isFinite(n));

  const fromDb = await getAgencySyllabusFromDb(agencySlug, {
    categories: filter?.categories,
    syllabusItemIds:
      retryIds.length > 0
        ? retryIds
        : filter?.syllabusItemIds,
  });

  let syllabusItems: AgencySyllabusItem[] = fromDb.items;
  if (syllabusItems.length === 0 && fromDb.rawCount === 0) {
    await syncFromPayloadFallback(agencySlug);
    const retry = await getAgencySyllabusFromDb(agencySlug, {
      categories: filter?.categories,
      syllabusItemIds: filter?.syllabusItemIds,
    });
    syllabusItems = retry.items;
  }

  if (syllabusItems.length === 0) {
    syllabusItems = syllabusItemsFromGuidelineRevision({
      guidelinesPayload: published.guidelinesPayload,
      guidelinesMarkdown: published.guidelinesMarkdown,
    });
  }

  if (syllabusItems.length === 0) {
    throw new Error(
      `แนวทางกรม ${agencySlug} ไม่มีรายหัวข้อ (exam_syllabus_items / examTopics) สำหรับสร้างข้อสอบ`,
    );
  }

  return {
    departmentCode: status.agency.slug,
    departmentName: status.agency.title,
    syllabusItems,
    aiSystemPrompt: published.aiSystemPrompt,
    guidelineRevisionId: published.id,
    guidelineRevisionNo: published.revisionNo,
  };
}

async function syncFromPayloadFallback(agencySlug: string) {
  const status = await getAgencyExamGuidelineStatus(agencySlug);
  if (!status.published) {
    return;
  }
  const { syncExamSyllabusForRevision } = await import(
    "@/modules/exam-syllabus/store"
  );
  const db = getDb();
  await syncExamSyllabusForRevision(db, {
    agencyId: status.agency.id,
    revisionId: status.published.id,
    guidelinesPayload: status.published.guidelinesPayload,
  });
}

/** สำหรับ debug/preview — ไม่ต้องโหลดทั้ง revision object */
export function previewSyllabusFromPayload(
  payload: Record<string, unknown> | null,
): AgencySyllabusItem[] {
  return buildAgencySyllabusItems(payload);
}