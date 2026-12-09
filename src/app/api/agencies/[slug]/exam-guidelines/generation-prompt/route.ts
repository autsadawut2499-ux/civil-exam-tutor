import { loadAgencyExamGenerationContext } from "@/modules/exam-guidelines/generation-context";
import { renderDepartmentForemanExamPrompt } from "@/modules/generation/prompts/department-foreman-exam";
import { jsonError, jsonOk } from "@/lib/http";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const url = new URL(request.url);
    const questionCount = Math.min(
      200,
      Math.max(1, Number(url.searchParams.get("question_count") ?? "100")),
    );
    const difficulty = url.searchParams.get("difficulty") ?? "mixed";

    const ctx = await loadAgencyExamGenerationContext(slug);
    const topicRows = ctx.syllabusItems.filter(
      (item) => !item.kind || item.kind === "topic",
    );
    const planSource = topicRows.length > 0 ? topicRows : ctx.syllabusItems;
    const uniqueTopics: typeof ctx.syllabusItems = [];
    for (const item of planSource) {
      if (
        !uniqueTopics.some((t) => t.syllabus_item_id === item.syllabus_item_id)
      ) {
        uniqueTopics.push(item);
      }
    }
    const topicCount = Math.max(1, uniqueTopics.length);
    const base = Math.floor(questionCount / topicCount);
    let rem = questionCount - base * topicCount;
    const roundFocus = uniqueTopics.map((s) => {
      const extra = rem > 0 ? 1 : 0;
      if (rem > 0) rem -= 1;
      return {
        syllabus_item_id: s.syllabus_item_id,
        count: Math.max(1, base + extra),
      };
    });

    const prompt = renderDepartmentForemanExamPrompt({
      departmentCode: ctx.departmentCode,
      departmentName: ctx.departmentName,
      questionCount,
      batchQuestionCount: Math.min(10, questionCount),
      difficulty,
      syllabusItemsJson: JSON.stringify(ctx.syllabusItems, null, 2),
      retryTopicsJson: "[]",
      roundFocusJson: JSON.stringify(roundFocus, null, 2),
      avoidTopicsJson: "[]",
      additionalAgencyInstructions: ctx.aiSystemPrompt,
    });

    return jsonOk({
      agencySlug: slug,
      departmentName: ctx.departmentName,
      syllabusItems: ctx.syllabusItems,
      guidelineRevisionNo: ctx.guidelineRevisionNo,
      prompt,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to build prompt";
    return jsonError(message, 404);
  }
}