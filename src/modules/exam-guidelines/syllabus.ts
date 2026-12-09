import "server-only";

import type { AgencyExamGuidelinePayload } from "@/types/agency-exam-guidelines";

export type SyllabusItemCategory =
  | "agency_info"
  | "civil_core"
  | "central_law"
  | "dept_law"
  | "dept_reg"
  /** ค่าเก่าใน JSON แนวทาง — map เป็น agency_info/dept_reg ตอนส่ง AI */
  | "agency_specific";

export type AgencySyllabusItem = {
  syllabus_item_id: number;
  category: SyllabusItemCategory;
  category_label: string;
  group: string | null;
  title: string;
  missions?: string[];
  subtopics?: string[];
  examples?: string[];
  notes?: string;
  weight?: number;
  item_key?: string;
  kind?: string;
};

type RawExamTopic = {
  order?: number;
  group?: string;
  title?: string;
  missions?: string[];
  subtopics?: string[];
  examples?: string[];
  notes?: string;
};

const GROUP_LABELS: Record<string, string> = {
  agency: "องค์กรและภารกิจ",
  structural: "โครงสร้าง",
  geotechnical: "ปฐพีและฐานราก",
  construction: "วิธีก่อสร้าง",
  architecture_safety: "สถาปัตย์และความปลอดภัย",
  construction_control: "ควบคุมงานก่อสร้าง",
  materials: "วัสดุก่อสร้าง",
  surveying: "สำรวจ",
  drafting: "แบบก่อสร้าง",
  estimation: "ประมาณราคา",
  law: "กฎหมาย",
  regulations: "ระเบียบกรม",
};

function resolveSyllabusCategory(
  group: string | undefined,
  order: number,
): SyllabusItemCategory {
  if (group === "agency") {
    return "agency_info";
  }
  if (group === "regulations") {
    return "dept_reg";
  }
  if (group === "law") {
    return order >= 13 ? "dept_law" : "central_law";
  }
  return "civil_core";
}

function extractExamTopics(
  payload: Record<string, unknown> | null | undefined,
): RawExamTopic[] {
  if (!payload) {
    return [];
  }
  const topics =
    (payload.examTopics as RawExamTopic[] | undefined) ??
    (payload.professionalCivilTopics as RawExamTopic[] | undefined);
  return Array.isArray(topics) ? topics : [];
}

export function buildAgencySyllabusItems(
  guidelinesPayload: AgencyExamGuidelinePayload | Record<string, unknown> | null,
): AgencySyllabusItem[] {
  const topics = extractExamTopics(
    guidelinesPayload as Record<string, unknown> | null,
  );
  return topics
    .filter((t) => typeof t.order === "number" && t.title)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((t) => {
      const order = t.order as number;
      const group = t.group ?? null;
      const category = resolveSyllabusCategory(group ?? undefined, order);
      return {
        syllabus_item_id: order,
        category,
        category_label: group ? (GROUP_LABELS[group] ?? group) : "ทั่วไป",
        group,
        title: t.title as string,
        missions: t.missions,
        subtopics: t.subtopics,
        examples: t.examples,
        notes: t.notes,
      };
    });
}

export function syllabusItemsFromGuidelineRevision(revision: {
  guidelinesPayload: Record<string, unknown> | null;
  guidelinesMarkdown?: string | null;
}): AgencySyllabusItem[] {
  const items = buildAgencySyllabusItems(revision.guidelinesPayload);
  if (items.length > 0) {
    return items;
  }
  if (revision.guidelinesMarkdown?.trim()) {
    return [
      {
        syllabus_item_id: 1,
        category: "agency_specific",
        category_label: "แนวทางกรม",
        group: "guidelines",
        title: "แนวทางการออกข้อสอบ (จากเอกสารกรม)",
        notes: revision.guidelinesMarkdown.slice(0, 4000),
      },
    ];
  }
  return [];
}