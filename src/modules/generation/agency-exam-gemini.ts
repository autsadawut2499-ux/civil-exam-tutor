import "server-only";

import type { AgencyExamGenerationContext } from "@/modules/exam-guidelines/generation-context";
import {
  GEMINI_GENERATE_TIMEOUT_MS,
  withTimeout,
} from "@/lib/ai-timeout";

import { renderDepartmentForemanExamPrompt } from "./prompts/department-foreman-exam";
import {
  isDuplicateStem,
  planBalancedTopicRounds,
  stemFingerprint,
} from "./question-bank";
import {
  agencyAiExamBatchSchema,
  type GeneratedQuestion,
} from "./schemas";
import { getGeminiJsonModel } from "./gemini-model";

/** Per-round batch size — keeps responses within token limits. */
const BATCH_SIZE = 10;
const MAX_EMPTY_ROUNDS = 3;

export type AgencyExamGenerationProgress = {
  generatedCount: number;
  targetCount: number;
  round: number;
  totalRounds: number;
  topicTitle?: string;
  syllabusItemId?: number;
  phase: "topic" | "fallback" | "done";
  message: string;
};

function normalizeChoiceKey(letter: string): string {
  return letter.trim().toLowerCase().replace(/[^a-d]/g, "").slice(0, 1);
}

function mapAgencyQuestionToInternal(
  q: {
    syllabus_item_id: number;
    category: string;
    difficulty: string;
    question_text: string;
    choice_a: string;
    choice_b: string;
    choice_c: string;
    choice_d: string;
    correct_choice: string;
    explanation: string;
    legal_or_standard_ref?: string;
  },
): GeneratedQuestion | null {
  const correctKey = normalizeChoiceKey(q.correct_choice);
  if (!["a", "b", "c", "d"].includes(correctKey)) {
    return null;
  }
  const choices = [
    { key: "a", label: q.choice_a },
    { key: "b", label: q.choice_b },
    { key: "c", label: q.choice_c },
    { key: "d", label: q.choice_d },
  ];
  if (choices.some((c) => !c.label?.trim())) {
    return null;
  }

  const topic = `syllabus:${q.syllabus_item_id} · ${q.category}`;
  let explanation = q.explanation.trim();
  if (q.legal_or_standard_ref?.trim()) {
    explanation += `\n\nอ้างอิง: ${q.legal_or_standard_ref.trim()}`;
  }

  return {
    stem: q.question_text.trim(),
    choices,
    correctKey,
    explanation,
    imageUrl: null,
    svgCode: null,
    topic,
    syllabusItemId: q.syllabus_item_id,
    difficulty: q.difficulty,
    legalOrStandardRef: q.legal_or_standard_ref ?? null,
  };
}

function avoidPayload(fingerprints: Set<string>, freshStems: string[]): string {
  const fromBank = [...fingerprints].slice(0, 60);
  const fromRun = freshStems.slice(-40).map((s) => stemFingerprint(s));
  return JSON.stringify([...new Set([...fromBank, ...fromRun])], null, 2);
}

export async function generateAgencyExamQuestionsWithGemini(
  ctx: AgencyExamGenerationContext,
  options: {
    questionCount: number;
    difficulty: string;
    retryTopics?: Array<number | string>;
    /** Fingerprints of stems already in the central bank / agency history */
    existingStemFingerprints?: Set<string>;
    onProgress?: (event: AgencyExamGenerationProgress) => void | Promise<void>;
  },
): Promise<GeneratedQuestion[]> {
  const model = getGeminiJsonModel();
  const targetTotal = options.questionCount;
  const all: GeneratedQuestion[] = [];
  const seen = new Set<string>(options.existingStemFingerprints ?? []);
  const avoidStems: string[] = [];
  let round = 0;

  const retryIds = (options.retryTopics ?? [])
    .map((t) => (typeof t === "number" ? t : Number.parseInt(String(t), 10)))
    .filter((n) => Number.isFinite(n));

  // ใช้หัวข้อ kind=topic ตามลำดับจริง; fallback เป็นรายการทั้งหมดถ้าไม่มี kind
  const topicRows = ctx.syllabusItems.filter(
    (item) => !item.kind || item.kind === "topic",
  );
  const planSource = topicRows.length > 0 ? topicRows : ctx.syllabusItems;

  // กระจายครบทุกหัวข้อจริง (ไม่ตัดเหลือ 10) — รอบเรียก AI ยังละ ≤10 ข้อ
  const plan = planBalancedTopicRounds(planSource, targetTotal, {
    preferredIds: retryIds,
  });

  const topicTitleById = new Map(
    planSource.map((item) => [item.syllabus_item_id, item.title]),
  );
  const estimatedRounds = Math.max(
    1,
    Math.ceil(targetTotal / BATCH_SIZE),
    plan.reduce((sum, p) => sum + Math.ceil(p.count / BATCH_SIZE), 0),
  );

  async function report(
    partial: Omit<AgencyExamGenerationProgress, "generatedCount" | "targetCount" | "round" | "totalRounds"> & {
      round?: number;
      totalRounds?: number;
    },
  ) {
    if (!options.onProgress) {
      return;
    }
    await options.onProgress({
      generatedCount: all.length,
      targetCount: targetTotal,
      round: partial.round ?? round,
      totalRounds: partial.totalRounds ?? estimatedRounds,
      topicTitle: partial.topicTitle,
      syllabusItemId: partial.syllabusItemId,
      phase: partial.phase,
      message: partial.message,
    });
  }

  const retryTopicsJson = JSON.stringify(options.retryTopics ?? [], null, 2);
  const syllabusJson = JSON.stringify(ctx.syllabusItems, null, 2);
  const validIds = new Set(ctx.syllabusItems.map((s) => s.syllabus_item_id));

  await report({
    phase: "topic",
    message: "รอสักครู่ AI กำลังสร้างข้อสอบ...",
    round: 0,
  });

  for (const focus of plan) {
    if (all.length >= targetTotal) {
      break;
    }
    let gotForTopic = 0;
    let emptyRounds = 0;
    const topicTitle = topicTitleById.get(focus.syllabus_item_id);

    while (
      gotForTopic < focus.count &&
      all.length < targetTotal &&
      emptyRounds < MAX_EMPTY_ROUNDS
    ) {
      const need = Math.min(
        BATCH_SIZE,
        focus.count - gotForTopic,
        targetTotal - all.length,
      );
      const roundFocus = [
        {
          syllabus_item_id: focus.syllabus_item_id,
          count: need,
        },
      ];
      round += 1;

      await report({
        phase: "topic",
        topicTitle,
        syllabusItemId: focus.syllabus_item_id,
        message: "รอสักครู่ AI กำลังสร้างข้อสอบ...",
      });

      const prompt = renderDepartmentForemanExamPrompt({
        departmentCode: ctx.departmentCode,
        departmentName: ctx.departmentName,
        questionCount: targetTotal,
        batchQuestionCount: need,
        difficulty: options.difficulty,
        syllabusItemsJson: syllabusJson,
        retryTopicsJson,
        roundFocusJson: JSON.stringify(roundFocus, null, 2),
        avoidTopicsJson: avoidPayload(seen, avoidStems),
        additionalAgencyInstructions: ctx.aiSystemPrompt,
      });

      const result = await withTimeout(
        model.generateContent(prompt),
        GEMINI_GENERATE_TIMEOUT_MS,
        "Exam generation AI",
      );
      const text = result.response.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        emptyRounds += 1;
        continue;
      }

      let batch: ReturnType<typeof agencyAiExamBatchSchema.parse>;
      try {
        batch = agencyAiExamBatchSchema.parse(parsed);
      } catch {
        emptyRounds += 1;
        continue;
      }
      let added = 0;

      for (const raw of batch.questions) {
        const mapped = mapAgencyQuestionToInternal(raw);
        if (!mapped) {
          continue;
        }
        if (!validIds.has(mapped.syllabusItemId ?? -1)) {
          continue;
        }
        // Prefer matching the focused topic; still accept valid syllabus ids if model mixes slightly
        if (
          mapped.syllabusItemId !== focus.syllabus_item_id &&
          gotForTopic < focus.count
        ) {
          // Allow only if we still need fill for other reasons later — skip off-topic in focused round
          continue;
        }
        if (isDuplicateStem(mapped.stem, seen)) {
          continue;
        }

        seen.add(stemFingerprint(mapped.stem));
        all.push(mapped);
        avoidStems.push(mapped.stem.slice(0, 120));
        gotForTopic += 1;
        added += 1;
        if (all.length >= targetTotal || gotForTopic >= focus.count) {
          break;
        }
      }

      if (added === 0) {
        emptyRounds += 1;
      } else {
        emptyRounds = 0;
      }

      await report({
        phase: "topic",
        topicTitle,
        syllabusItemId: focus.syllabus_item_id,
        message: `สร้างแล้ว ${all.length}/${targetTotal} ข้อ · หัวข้อ ${focus.syllabus_item_id} (${gotForTopic}/${focus.count})`,
      });
    }
  }

  // Fallback: เติมจนครบ targetTotal ด้วยชุดย่อย ≤ BATCH_SIZE (ไม่ยึด 10×10 ตายตัว)
  let emptyRounds = 0;
  const maxFallbackRounds = Math.max(
    MAX_EMPTY_ROUNDS * 3,
    Math.ceil((targetTotal - all.length) / BATCH_SIZE) * 3 + 2,
  );
  while (all.length < targetTotal && emptyRounds < maxFallbackRounds) {
    const need = Math.min(BATCH_SIZE, targetTotal - all.length);
    const remainingPlan = planBalancedTopicRounds(planSource, need);
    round += 1;
    await report({
      phase: "fallback",
      message: `กำลังเติมข้อสอบที่เหลือ… (${all.length}/${targetTotal})`,
    });

    const prompt = renderDepartmentForemanExamPrompt({
      departmentCode: ctx.departmentCode,
      departmentName: ctx.departmentName,
      questionCount: targetTotal,
      batchQuestionCount: need,
      difficulty: options.difficulty,
      syllabusItemsJson: syllabusJson,
      retryTopicsJson,
      roundFocusJson: JSON.stringify(remainingPlan, null, 2),
      avoidTopicsJson: avoidPayload(seen, avoidStems),
      additionalAgencyInstructions: ctx.aiSystemPrompt,
    });

    const result = await withTimeout(
      model.generateContent(prompt),
      GEMINI_GENERATE_TIMEOUT_MS,
      "Exam generation AI",
    );
    const text = result.response.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      emptyRounds += 1;
      continue;
    }

    let batch: ReturnType<typeof agencyAiExamBatchSchema.parse>;
    try {
      batch = agencyAiExamBatchSchema.parse(parsed);
    } catch {
      emptyRounds += 1;
      continue;
    }
    let added = 0;
    for (const raw of batch.questions) {
      const mapped = mapAgencyQuestionToInternal(raw);
      if (!mapped || !validIds.has(mapped.syllabusItemId ?? -1)) {
        continue;
      }
      if (isDuplicateStem(mapped.stem, seen)) {
        continue;
      }
      seen.add(stemFingerprint(mapped.stem));
      all.push(mapped);
      avoidStems.push(mapped.stem.slice(0, 120));
      added += 1;
      if (all.length >= targetTotal) {
        break;
      }
    }
    if (added === 0) {
      emptyRounds += 1;
    } else {
      emptyRounds = 0;
    }

    await report({
      phase: "fallback",
      message: `สร้างแล้ว ${all.length}/${targetTotal} ข้อ`,
    });
  }

  if (all.length === 0) {
    throw new Error("Gemini returned no agency exam questions");
  }
  if (all.length < targetTotal) {
    throw new Error(
      `สร้างข้อสอบได้เพียง ${all.length}/${targetTotal} ข้อ — ไม่ครบตามเป้าหมาย`,
    );
  }

  const finalQuestions = all.slice(0, targetTotal);
  await report({
    phase: "done",
    round,
    totalRounds: Math.max(estimatedRounds, round),
    message: `สร้างครบ ${finalQuestions.length} ข้อแล้ว`,
  });

  return finalQuestions;
}
