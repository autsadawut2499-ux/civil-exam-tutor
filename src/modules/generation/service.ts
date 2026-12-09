import "server-only";

import { eq } from "drizzle-orm";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { getDb } from "@/db";
import {
  questionSetItems,
  questionSets,
  questions,
  sourceDocuments,
} from "@/db/schema";
import { loadAgencyExamGenerationContext } from "@/modules/exam-guidelines/generation-context";
import { getAgencyBySlugOrThrow } from "@/modules/exam-guidelines/store";
import {
  upsertAgencyForemanExamSubject,
  upsertSubjectFromSource,
} from "@/modules/subjects/repository";
import type { SourceDocumentInput } from "@/types/exam";

import {
  generateAgencyExamQuestionsWithGemini,
  type AgencyExamGenerationProgress,
} from "./agency-exam-gemini";
import { generateQuestionsWithGemini } from "./gemini";
import {
  loadBankStemFingerprints,
  withCentralBankTag,
} from "./question-bank";
import { generateRequestSchema, sourceDocumentSchema } from "./schemas";

export type { AgencyExamGenerationProgress };

const SAMPLE_FILES: Record<string, string> = {
  "materials-concrete-technology": "sample-concrete.json",
  "structural-design": "sample-steel.json",
};

async function loadSampleSource(slug: string): Promise<SourceDocumentInput> {
  const file = SAMPLE_FILES[slug];
  if (!file) {
    throw new Error("Unknown sample slug");
  }
  const filePath = path.join(process.cwd(), "content", "civil", file);
  const raw = await readFile(filePath, "utf8");
  return sourceDocumentSchema.parse(JSON.parse(raw));
}

function questionTagsFromGenerated(
  q: Awaited<ReturnType<typeof generateAgencyExamQuestionsWithGemini>>[number],
) {
  const tags: string[] = [];
  if (q.syllabusItemId != null) {
    tags.push(`syllabus_item_id:${q.syllabusItemId}`);
  }
  if (q.difficulty) {
    tags.push(`difficulty:${q.difficulty}`);
  }
  if (q.legalOrStandardRef?.trim()) {
    tags.push(`ref:${q.legalOrStandardRef.trim().slice(0, 200)}`);
  }
  const cat = (q as { category?: string }).category;
  if (
    cat === "agency_info" ||
    cat === "civil_core" ||
    cat === "central_law" ||
    cat === "dept_law" ||
    cat === "dept_reg"
  ) {
    tags.push(`category:${cat}`);
  }
  return tags.length > 0 ? tags : null;
}

export async function generateAndStoreAgencyExamSet(
  input: unknown,
  options?: {
    onProgress?: (
      event: AgencyExamGenerationProgress,
    ) => void | Promise<void>;
    /** หยุดสร้างก่อนถึงเวลา absolute นี้ เพื่อเหลือเวลาบันทึก DB */
    deadlineAt?: number;
  },
) {
  const body = generateRequestSchema.parse(input);
  if (!body.agencySlug) {
    throw new Error("agencySlug is required");
  }

  const db = getDb();
  const agency = await getAgencyBySlugOrThrow(db, body.agencySlug);
  const ctx = await loadAgencyExamGenerationContext(body.agencySlug, {
    categories: body.syllabusCategories,
    retryTopics: body.retryTopics,
  });
  const subject = await upsertAgencyForemanExamSubject({
    slug: agency.slug,
    title: agency.title,
  });

  const sourcePayload = {
    mode: "agency_foreman_exam",
    agencySlug: agency.slug,
    agencyTitle: agency.title,
    guidelineRevisionId: ctx.guidelineRevisionId,
    guidelineRevisionNo: ctx.guidelineRevisionNo,
    syllabusItemCount: ctx.syllabusItems.length,
    difficulty: body.difficulty,
    retryTopics: body.retryTopics ?? [],
  };

  const [doc] = await db
    .insert(sourceDocuments)
    .values({
      subjectId: subject.id,
      agencyId: agency.id,
      title: `${subject.title} (rev ${ctx.guidelineRevisionNo})`,
      payload: sourcePayload,
      status: "processing",
    })
    .returning();

  try {
    const existingStemFingerprints = await loadBankStemFingerprints({
      agencyId: agency.id,
    });

    const generated = await generateAgencyExamQuestionsWithGemini(ctx, {
      questionCount: body.questionCount,
      difficulty: body.difficulty ?? "mixed",
      retryTopics: body.retryTopics,
      existingStemFingerprints,
      onProgress: options?.onProgress,
      deadlineAt: options?.deadlineAt,
    });

    const insertedQuestions = await db
      .insert(questions)
      .values(
        generated.map((q) => ({
          subjectId: subject.id,
          agencyId: agency.id,
          sourceDocumentId: doc.id,
          stem: q.stem,
          choices: q.choices,
          correctKey: q.correctKey,
          explanation: q.explanation?.trim() || "",
          imageUrl: q.imageUrl ?? null,
          svgCode: q.svgCode ?? null,
          topic: q.topic ?? null,
          tags: withCentralBankTag(questionTagsFromGenerated(q)),
        })),
      )
      .returning();

    const setTitle =
      body.setTitle ??
      `${agency.title} · ${subject.title} ${new Date().toLocaleDateString("th-TH")}`;

    const [set] = await db
      .insert(questionSets)
      .values({
        subjectId: subject.id,
        agencyId: agency.id,
        title: setTitle,
        targetCount: insertedQuestions.length,
        status: "ready",
      })
      .returning();

    await db.insert(questionSetItems).values(
      insertedQuestions.map((q, index) => ({
        setId: set.id,
        questionId: q.id,
        ordinal: index + 1,
      })),
    );

    await db
      .update(sourceDocuments)
      .set({ status: "ready" })
      .where(eq(sourceDocuments.id, doc.id));

    return {
      agency: { id: agency.id, slug: agency.slug, title: agency.title },
      subject: {
        id: subject.id,
        slug: subject.slug,
        title: subject.title,
      },
      guidelineRevisionNo: ctx.guidelineRevisionNo,
      sourceDocumentId: doc.id,
      setId: set.id,
      questionCount: insertedQuestions.length,
    };
  } catch (error) {
    await db
      .update(sourceDocuments)
      .set({
        status: "failed",
        errorMessage:
          error instanceof Error ? error.message : "Generation failed",
      })
      .where(eq(sourceDocuments.id, doc.id));
    throw error;
  }
}

export async function generateAndStoreExamSet(input: unknown) {
  const body = generateRequestSchema.parse(input);
  if (body.agencySlug) {
    return generateAndStoreAgencyExamSet(body);
  }

  let source: SourceDocumentInput;
  if (body.source) {
    source = sourceDocumentSchema.parse(body.source);
  } else if (body.sampleSlug) {
    source = await loadSampleSource(body.sampleSlug);
  } else {
    throw new Error("Provide source JSON or sampleSlug");
  }

  const subject = await upsertSubjectFromSource(source);
  const db = getDb();

  const [doc] = await db
    .insert(sourceDocuments)
    .values({
      subjectId: subject.id,
      title: source.subject.title,
      payload: source,
      status: "processing",
    })
    .returning();

  try {
    const existingStemFingerprints = await loadBankStemFingerprints({
      subjectId: subject.id,
    });

    const generated = await generateQuestionsWithGemini(
      source,
      body.questionCount,
      { existingStemFingerprints },
    );

    const insertedQuestions = await db
      .insert(questions)
      .values(
        generated.map((q) => ({
          subjectId: subject.id,
          sourceDocumentId: doc.id,
          stem: q.stem,
          choices: q.choices,
          correctKey: q.correctKey,
          explanation: q.explanation?.trim() || "",
          imageUrl: q.imageUrl ?? null,
          svgCode: q.svgCode ?? null,
          topic: q.topic ?? null,
          tags: withCentralBankTag(null),
        })),
      )
      .returning();

    const setTitle =
      body.setTitle ??
      `${source.subject.title} ชุด ${new Date().toLocaleDateString("th-TH")}`;

    const [set] = await db
      .insert(questionSets)
      .values({
        subjectId: subject.id,
        title: setTitle,
        targetCount: insertedQuestions.length,
        status: "ready",
      })
      .returning();

    await db.insert(questionSetItems).values(
      insertedQuestions.map((q, index) => ({
        setId: set.id,
        questionId: q.id,
        ordinal: index + 1,
      })),
    );

    await db
      .update(sourceDocuments)
      .set({ status: "ready" })
      .where(eq(sourceDocuments.id, doc.id));

    return {
      subject: {
        id: subject.id,
        slug: subject.slug,
        title: subject.title,
      },
      sourceDocumentId: doc.id,
      setId: set.id,
      questionCount: insertedQuestions.length,
    };
  } catch (error) {
    await db
      .update(sourceDocuments)
      .set({
        status: "failed",
        errorMessage:
          error instanceof Error ? error.message : "Generation failed",
      })
      .where(eq(sourceDocuments.id, doc.id));
    throw error;
  }
}