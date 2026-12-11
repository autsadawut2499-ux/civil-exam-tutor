import "server-only";

import type { AgencyExamGenerationContext } from "@/modules/exam-guidelines/generation-context";
import {
  GEMINI_GENERATE_TIMEOUT_MS,
  GENERATION_MIN_ACCEPT_RATIO,
  GENERATION_SAVE_BUFFER_MS,
  withTimeout,
} from "@/lib/ai-timeout";

import { renderDepartmentForemanExamPrompt } from "./prompts/department-foreman-exam";
import { buildOagReferenceBlockForTopics } from "./oag-reference-loader";
import {
  chunkTopicPlanIntoBatches,
  isDuplicateStem,
  planBalancedTopicRounds,
  stemFingerprint,
  type TopicRoundFocus,
} from "./question-bank";
import {
  agencyAiExamBatchSchema,
  type GeneratedQuestion,
} from "./schemas";
import { getGeminiJsonModel } from "./gemini-model";

/** รอบละ ~20 ข้อ รวมหลายหัวข้อใน ROUND_FOCUS เดียว */
const BATCH_SIZE = 20;
const MAX_EMPTY_ROUNDS = 2;

/** ดึง JSON จากคำตอบที่อาจมี ```json ... ``` หรือข้อความคั่น */
function parseAiJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1].trim());
    }
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("AI response is not valid JSON");
  }
}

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

  return {
    stem: q.question_text.trim(),
    choices,
    correctKey,
    explanation: "",
    imageUrl: null,
    svgCode: null,
    topic,
    syllabusItemId: q.syllabus_item_id,
    difficulty: q.difficulty,
    legalOrStandardRef: null,
  };
}

function avoidPayload(fingerprints: Set<string>, freshStems: string[]): string {
  const fromBank = [...fingerprints].slice(0, 60);
  const fromRun = freshStems.slice(-40).map((s) => stemFingerprint(s));
  return JSON.stringify([...new Set([...fromBank, ...fromRun])], null, 2);
}

function minAcceptableCount(targetTotal: number): number {
  return Math.max(20, Math.ceil(targetTotal * GENERATION_MIN_ACCEPT_RATIO));
}

function focusBatchNeed(focus: TopicRoundFocus[]): number {
  return focus.reduce((sum, item) => sum + item.count, 0);
}

export async function generateAgencyExamQuestionsWithGemini(
  ctx: AgencyExamGenerationContext,
  options: {
    questionCount: number;
    difficulty: string;
    retryTopics?: Array<number | string>;
    existingStemFingerprints?: Set<string>;
    onProgress?: (event: AgencyExamGenerationProgress) => void | Promise<void>;
    deadlineAt?: number;
  },
): Promise<GeneratedQuestion[]> {
  const model = getGeminiJsonModel();
  const targetTotal = options.questionCount;
  const all: GeneratedQuestion[] = [];
  const seen = new Set<string>(options.existingStemFingerprints ?? []);
  const avoidStems: string[] = [];
  let round = 0;
  let stoppedForDeadline = false;

  const retryIds = (options.retryTopics ?? [])
    .map((t) => (typeof t === "number" ? t : Number.parseInt(String(t), 10)))
    .filter((n) => Number.isFinite(n));

  const topicRows = ctx.syllabusItems.filter(
    (item) => !item.kind || item.kind === "topic",
  );
  const planSource = topicRows.length > 0 ? topicRows : ctx.syllabusItems;

  const isOagStrict = ctx.departmentCode === "oag";
  const plan = planBalancedTopicRounds(planSource, targetTotal, {
    preferredIds: retryIds,
  });

  // เฉพาะสำนักงานอัยการสูงสุด (oag): แยก batch กลุ่มราชการ/กฎหมาย (1-5) กับกลุ่มงานช่าง (6-12) ไม่ปนในรอบเดียวกัน
  const batches = isOagStrict
    ? [
        ...chunkTopicPlanIntoBatches(
          plan.filter((item) => item.syllabus_item_id <= 5),
          BATCH_SIZE,
        ),
        ...chunkTopicPlanIntoBatches(
          plan.filter((item) => item.syllabus_item_id >= 6),
          BATCH_SIZE,
        ),
      ]
    : chunkTopicPlanIntoBatches(plan, BATCH_SIZE);

  const topicTitleById = new Map(
    planSource.map((item) => [item.syllabus_item_id, item.title]),
  );
  const topicCategoryById = new Map(
    planSource.map((item) => [item.syllabus_item_id, item.category]),
  );
  const estimatedRounds = Math.max(
    1,
    batches.length,
    Math.ceil(targetTotal / BATCH_SIZE),
  );

  async function report(
    partial: Omit<
      AgencyExamGenerationProgress,
      "generatedCount" | "targetCount" | "round" | "totalRounds"
    > & {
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

  function remainingMs(): number | null {
    if (options.deadlineAt == null) {
      return null;
    }
    return options.deadlineAt - Date.now();
  }

  function canStartAiRound(): boolean {
    const left = remainingMs();
    if (left == null) {
      return true;
    }
    return left > GENERATION_SAVE_BUFFER_MS + 8_000;
  }

  function aiTimeoutForRound(): number {
    const left = remainingMs();
    if (left == null) {
      return GEMINI_GENERATE_TIMEOUT_MS;
    }
    return Math.max(
      12_000,
      Math.min(GEMINI_GENERATE_TIMEOUT_MS, left - GENERATION_SAVE_BUFFER_MS),
    );
  }

  const retryTopicsJson = JSON.stringify(options.retryTopics ?? [], null, 2);
  const syllabusJson = JSON.stringify(ctx.syllabusItems, null, 2);
  const validIds = new Set(ctx.syllabusItems.map((s) => s.syllabus_item_id));

  await report({
    phase: "topic",
    message: "รอสักครู่ AI กำลังสร้างข้อสอบ...",
    round: 0,
  });

  async function runFocusBatch(
    roundFocus: TopicRoundFocus[],
    phase: "topic" | "fallback",
  ): Promise<number> {
    const need = Math.min(
      focusBatchNeed(roundFocus),
      targetTotal - all.length,
      BATCH_SIZE,
    );
    if (need <= 0) {
      return 0;
    }

    // ปรับ count ใน focus ให้รวมไม่เกิน need
    let remainingNeed = need;
    const trimmedFocus: TopicRoundFocus[] = [];
    for (const item of roundFocus) {
      if (remainingNeed <= 0) {
        break;
      }
      const take = Math.min(item.count, remainingNeed);
      if (take > 0) {
        trimmedFocus.push({
          syllabus_item_id: item.syllabus_item_id,
          count: take,
        });
        remainingNeed -= take;
      }
    }
    if (trimmedFocus.length === 0) {
      return 0;
    }

    const batchNeed = focusBatchNeed(trimmedFocus);
    round += 1;
    const primaryId = trimmedFocus[0]?.syllabus_item_id;
    await report({
      phase,
      topicTitle: primaryId != null ? topicTitleById.get(primaryId) : undefined,
      syllabusItemId: primaryId,
      message:
        phase === "fallback"
          ? `กำลังเติมข้อสอบที่เหลือ… (${all.length}/${targetTotal})`
          : `สร้างรอบที่ ${round} · รวม ${trimmedFocus.length} หัวข้อ (~${batchNeed} ข้อ)`,
    });

    const oagRefBlock = isOagStrict
      ? await buildOagReferenceBlockForTopics(
          trimmedFocus.map((f) => f.syllabus_item_id),
        )
      : "";
    const combinedInstructions = [ctx.aiSystemPrompt, oagRefBlock]
      .filter((s): s is string => Boolean(s && s.trim().length > 0))
      .join("\n\n");

    const prompt = renderDepartmentForemanExamPrompt({
      departmentCode: ctx.departmentCode,
      departmentName: ctx.departmentName,
      questionCount: targetTotal,
      batchQuestionCount: batchNeed,
      difficulty: options.difficulty,
      syllabusItemsJson: syllabusJson,
      retryTopicsJson,
      roundFocusJson: JSON.stringify(trimmedFocus, null, 2),
      avoidTopicsJson: avoidPayload(seen, avoidStems),
      additionalAgencyInstructions: combinedInstructions || null,
    });

    let text: string;
    try {
      const result = await withTimeout(
        model.generateContent(prompt),
        aiTimeoutForRound(),
        "Exam generation AI",
      );
      text = result.response.text();
    } catch {
      return 0;
    }

    let parsed: unknown;
    try {
      parsed = parseAiJson(text);
    } catch {
      return 0;
    }

    let batch: ReturnType<typeof agencyAiExamBatchSchema.parse>;
    try {
      batch = agencyAiExamBatchSchema.parse(parsed);
    } catch {
      return 0;
    }

    const remainingById = new Map(
      trimmedFocus.map((item) => [item.syllabus_item_id, item.count]),
    );
    const fallbackId = trimmedFocus[0]?.syllabus_item_id;
    let added = 0;

    for (const raw of batch.questions) {
      if (all.length >= targetTotal) {
        break;
      }
      let mapped = mapAgencyQuestionToInternal(raw);
      if (!mapped) {
        continue;
      }
      if (!validIds.has(mapped.syllabusItemId ?? -1)) {
        // เฉพาะ oag: ตัดทิ้งทันทีถ้า AI ตอบ syllabus_item_id นอกกรอบ 1-12
        if (isOagStrict || fallbackId == null) {
          continue;
        }
        const fallbackCat =
          topicCategoryById.get(fallbackId) || raw.category || "civil_core";
        mapped = {
          ...mapped,
          syllabusItemId: fallbackId,
          topic: `syllabus:${fallbackId} · ${fallbackCat}`,
        };
      }

      const sid = mapped.syllabusItemId ?? -1;
      const leftForId = remainingById.get(sid);
      if (leftForId == null || leftForId <= 0) {
        // รับข้อจากหัวข้ออื่นในรอบนี้ถ้ายังมีโควต้ารวม (สำหรับ oag ห้ามย้ายข้ามกลุ่ม 1-5 กับ 6-12)
        const anyLeft = [...remainingById.values()].some((n) => n > 0);
        if (!anyLeft) {
          continue;
        }
        const sourceIsOagLaw = sid >= 1 && sid <= 5;
        const reassign = trimmedFocus.find((f) => {
          if ((remainingById.get(f.syllabus_item_id) ?? 0) <= 0) {
            return false;
          }
          if (isOagStrict) {
            const targetIsOagLaw =
              f.syllabus_item_id >= 1 && f.syllabus_item_id <= 5;
            return sourceIsOagLaw === targetIsOagLaw;
          }
          return true;
        });
        if (!reassign) {
          continue;
        }
        const reassignCat =
          topicCategoryById.get(reassign.syllabus_item_id) ||
          raw.category ||
          "civil_core";
        mapped = {
          ...mapped,
          syllabusItemId: reassign.syllabus_item_id,
          topic: `syllabus:${reassign.syllabus_item_id} · ${reassignCat}`,
        };
      }

      const assignId = mapped.syllabusItemId ?? -1;
      if ((remainingById.get(assignId) ?? 0) <= 0) {
        continue;
      }
      const authoritativeCat = topicCategoryById.get(assignId);
      if (authoritativeCat) {
        mapped = {
          ...mapped,
          topic: `syllabus:${assignId} · ${authoritativeCat}`,
        };
      }
      if (isDuplicateStem(mapped.stem, seen)) {
        continue;
      }

      seen.add(stemFingerprint(mapped.stem));
      all.push(mapped);
      avoidStems.push(mapped.stem.slice(0, 120));
      remainingById.set(assignId, (remainingById.get(assignId) ?? 1) - 1);
      added += 1;
    }

    await report({
      phase,
      message: `สร้างแล้ว ${all.length}/${targetTotal} ข้อ`,
    });
    return added;
  }

  batchLoop: for (const focus of batches) {
    if (all.length >= targetTotal) {
      break;
    }
    if (!canStartAiRound()) {
      stoppedForDeadline = true;
      break;
    }

    let emptyRounds = 0;
    while (emptyRounds < MAX_EMPTY_ROUNDS && all.length < targetTotal) {
      if (!canStartAiRound()) {
        stoppedForDeadline = true;
        break batchLoop;
      }
      const stillNeed = targetTotal - all.length;
      let rem = Math.min(stillNeed, focusBatchNeed(focus));
      const roundFocus: TopicRoundFocus[] = [];
      for (const item of focus) {
        if (rem <= 0) {
          break;
        }
        const take = Math.min(item.count, rem);
        roundFocus.push({
          syllabus_item_id: item.syllabus_item_id,
          count: take,
        });
        rem -= take;
      }
      const added = await runFocusBatch(roundFocus, "topic");
      if (added === 0) {
        emptyRounds += 1;
      } else {
        break;
      }
    }
  }

  // Fallback: เติมจนครบหรือจนใกล้หมดเวลา
  let emptyRounds = 0;
  const maxFallbackRounds = Math.max(
    MAX_EMPTY_ROUNDS * 3,
    Math.ceil((targetTotal - all.length) / BATCH_SIZE) * 2 + 2,
  );
  while (
    all.length < targetTotal &&
    emptyRounds < maxFallbackRounds &&
    !stoppedForDeadline
  ) {
    if (!canStartAiRound()) {
      stoppedForDeadline = true;
      break;
    }

    const need = Math.min(BATCH_SIZE, targetTotal - all.length);
    const remainingPlan = planBalancedTopicRounds(planSource, need);
    const fallbackChunks = chunkTopicPlanIntoBatches(remainingPlan, BATCH_SIZE);
    const focus = fallbackChunks[0] ?? remainingPlan;
    const added = await runFocusBatch(focus, "fallback");
    if (added === 0) {
      emptyRounds += 1;
    } else {
      emptyRounds = 0;
    }
  }

  if (all.length === 0) {
    throw new Error("Gemini returned no agency exam questions");
  }

  const acceptable = minAcceptableCount(targetTotal);
  if (all.length < targetTotal) {
    if (all.length >= acceptable) {
      await report({
        phase: "done",
        round,
        totalRounds: Math.max(estimatedRounds, round),
        message: stoppedForDeadline
          ? `ใกล้หมดเวลาเซิร์ฟเวอร์ — บันทึก ${all.length}/${targetTotal} ข้อที่มีแล้ว`
          : `สร้างได้ ${all.length}/${targetTotal} ข้อ — บันทึกชุดนี้เพื่อใช้งานได้`,
      });
      return all;
    }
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
