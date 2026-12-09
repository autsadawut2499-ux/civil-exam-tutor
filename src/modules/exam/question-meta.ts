export type SyllabusCategoryValue =
  | "agency_info"
  | "civil_core"
  | "central_law"
  | "dept_law"
  | "dept_reg";

export type QuestionAnalyticsMeta = {
  syllabusItemId: number | null;
  category: SyllabusCategoryValue | null;
  legalOrStandardRef: string | null;
  topicTitle: string | null;
};

export function parseQuestionTags(tags: string[] | null | undefined): QuestionAnalyticsMeta {
  const list = tags ?? [];
  let syllabusItemId: number | null = null;
  let legalOrStandardRef: string | null = null;
  let topicTitle: string | null = null;

  for (const tag of list) {
    if (tag.startsWith("syllabus_item_id:")) {
      const n = Number.parseInt(tag.split(":")[1] ?? "", 10);
      if (Number.isFinite(n)) {
        syllabusItemId = n;
      }
    }
    if (tag.startsWith("ref:")) {
      legalOrStandardRef = tag.slice(4).trim() || null;
    }
  }

  let category: SyllabusCategoryValue | null = null;
  for (const tag of list) {
    if (tag.startsWith("category:")) {
      const raw = tag.slice(9).trim();
      if (
        raw === "agency_info" ||
        raw === "civil_core" ||
        raw === "central_law" ||
        raw === "dept_law" ||
        raw === "dept_reg"
      ) {
        category = raw;
      }
    }
  }

  return {
    syllabusItemId,
    category,
    legalOrStandardRef,
    topicTitle,
  };
}

export function parseTopicField(topic: string | null | undefined): {
  syllabusItemId: number | null;
  topicTitle: string | null;
} {
  if (!topic?.trim()) {
    return { syllabusItemId: null, topicTitle: null };
  }
  const match = topic.match(/^syllabus:(\d+)\s*·\s*(.+)$/);
  if (match) {
    return {
      syllabusItemId: Number.parseInt(match[1], 10),
      topicTitle: match[2].trim(),
    };
  }
  return { syllabusItemId: null, topicTitle: topic };
}

export function mergeQuestionMeta(input: {
  topic?: string | null;
  tags?: string[] | null;
}): QuestionAnalyticsMeta {
  const fromTopic = parseTopicField(input.topic);
  const fromTags = parseQuestionTags(input.tags);
  return {
    syllabusItemId: fromTags.syllabusItemId ?? fromTopic.syllabusItemId,
    category: fromTags.category,
    legalOrStandardRef: fromTags.legalOrStandardRef,
    topicTitle: fromTopic.topicTitle ?? fromTags.topicTitle,
  };
}