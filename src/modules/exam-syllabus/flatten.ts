export type ExamSyllabusCategoryValue =
  | "agency_info"
  | "civil_core"
  | "central_law"
  | "dept_law"
  | "dept_reg";

export type ExamSyllabusItemKindValue =
  | "topic"
  | "subtopic"
  | "mission"
  | "legal_ref";

export type FlatSyllabusRow = {
  itemKey: string;
  parentItemKey: string | null;
  kind: ExamSyllabusItemKindValue;
  category: ExamSyllabusCategoryValue;
  syllabusItemId: number;
  displayOrder: number;
  title: string;
  detailMarkdown: string | null;
  legalReference: string | null;
  subtopics: string[] | null;
  weight: number;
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

function topicCategory(
  group: string | undefined,
  order: number,
): ExamSyllabusCategoryValue {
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

function legalRefCategory(
  group: string | undefined,
  order: number,
): ExamSyllabusCategoryValue {
  if (group === "regulations") {
    return "dept_reg";
  }
  if (group === "law") {
    return order >= 13 ? "dept_law" : "central_law";
  }
  if (group === "agency") {
    return "agency_info";
  }
  return "dept_reg";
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

/**
 * แปลงแนวทางกรมเป็นแถว syllabus แยกย่อย (หัวข้อ / ภารกิจ / หัวข้อย่อย / กฎหมายอ้างอิงทีละเรื่อง)
 */
export function flattenGuidelinePayloadToSyllabusRows(
  payload: Record<string, unknown> | null | undefined,
): FlatSyllabusRow[] {
  const topics = extractExamTopics(payload)
    .filter((t) => typeof t.order === "number" && t.title?.trim())
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const rows: FlatSyllabusRow[] = [];

  for (const t of topics) {
    const order = t.order as number;
    const group = t.group;
    const parentKey = `topic:${order}`;
    const category = topicCategory(group, order);

    rows.push({
      itemKey: parentKey,
      parentItemKey: null,
      kind: "topic",
      category,
      syllabusItemId: order,
      displayOrder: order * 100,
      title: t.title!.trim(),
      detailMarkdown: t.notes?.trim() ?? null,
      legalReference: null,
      subtopics:
        t.subtopics && t.subtopics.length > 0 ? [...t.subtopics] : null,
      weight: 10,
    });

    t.missions?.forEach((mission, index) => {
      const text = mission.trim();
      if (!text) {
        return;
      }
      rows.push({
        itemKey: `${parentKey}:mission:${index}`,
        parentItemKey: parentKey,
        kind: "mission",
        category: order === 1 ? "agency_info" : category,
        syllabusItemId: order,
        displayOrder: order * 100 + 10 + index,
        title: text,
        detailMarkdown: null,
        legalReference: null,
        subtopics: null,
        weight: 6,
      });
    });

    t.subtopics?.forEach((sub, index) => {
      const text = sub.trim();
      if (!text) {
        return;
      }
      rows.push({
        itemKey: `${parentKey}:sub:${index}`,
        parentItemKey: parentKey,
        kind: "subtopic",
        category,
        syllabusItemId: order,
        displayOrder: order * 100 + 20 + index,
        title: text,
        detailMarkdown: null,
        legalReference: null,
        subtopics: null,
        weight: 5,
      });
    });

    t.examples?.forEach((example, index) => {
      const text = example.trim();
      if (!text) {
        return;
      }
      rows.push({
        itemKey: `${parentKey}:legal:${index}`,
        parentItemKey: parentKey,
        kind: "legal_ref",
        category: legalRefCategory(group, order),
        syllabusItemId: order,
        displayOrder: order * 100 + 30 + index,
        title: text,
        detailMarkdown: null,
        legalReference: text,
        subtopics: null,
        weight: 8,
      });
    });
  }

  return rows;
}