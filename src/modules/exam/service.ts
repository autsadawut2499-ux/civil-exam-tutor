import "server-only";

import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import {
  agencies,
  attemptAnswers,
  curriculumTracks,
  examAttempts,
  questionSetItems,
  questionSets,
  questions,
  subjects,
} from "@/db/schema";
import { mergeQuestionMeta } from "@/modules/exam/question-meta";
import {
  recordGradedAttempt,
  resolveCategoriesBySyllabusIds,
} from "@/modules/exam/mastery";
import { ensureQuestionsTaggedInCentralBank } from "@/modules/generation/question-bank";
import {
  getActiveTrackBySlug,
  getSubjectById,
  seedProfessionalCivilSubjects,
} from "@/modules/subjects/repository";
import { PROFESSIONAL_CIVIL_TRACK_SLUG } from "@/modules/subjects/catalog";
import type {
  ExamResultPayload,
  ExamSessionPayload,
} from "@/types/exam";

async function assertSetScope(setId: string) {
  const db = getDb();
  const rows = await db
    .select({
      setId: questionSets.id,
      subjectId: questionSets.subjectId,
      setAgencyId: questionSets.agencyId,
      questionSubjectId: questions.subjectId,
      questionAgencyId: questions.agencyId,
    })
    .from(questionSetItems)
    .innerJoin(questionSets, eq(questionSetItems.setId, questionSets.id))
    .innerJoin(questions, eq(questionSetItems.questionId, questions.id))
    .where(eq(questionSetItems.setId, setId));

  if (rows.length === 0) {
    throw new Error("Question set is empty");
  }
  const setSubjectId = rows[0].subjectId;
  const setAgencyId = rows[0].setAgencyId ?? null;
  const mixedSubject = rows.some((r) => r.questionSubjectId !== setSubjectId);
  if (mixedSubject) {
    throw new Error("Question set contains mixed subjects");
  }
  const mixedAgency = rows.some(
    (r) => (r.questionAgencyId ?? null) !== setAgencyId,
  );
  if (mixedAgency) {
    throw new Error("Question set contains mixed agencies");
  }
  return { subjectId: setSubjectId, agencyId: setAgencyId };
}

export async function listSubjectsWithCounts(trackSlug?: string) {
  const resolvedTrack = trackSlug ?? PROFESSIONAL_CIVIL_TRACK_SLUG;
  await seedProfessionalCivilSubjects();
  const track = await getActiveTrackBySlug(resolvedTrack);
  if (!track) {
    return [];
  }

  const db = getDb();
  const rows = await db
    .select({
      id: subjects.id,
      slug: subjects.slug,
      title: subjects.title,
      description: subjects.description,
      sortOrder: subjects.sortOrder,
      questionCount: sql<number>`count(distinct ${questions.id})::int`,
      setCount: sql<number>`count(distinct ${questionSets.id})::int`,
      trackSlug: curriculumTracks.slug,
      trackTitle: curriculumTracks.title,
    })
    .from(subjects)
    .innerJoin(curriculumTracks, eq(subjects.trackId, curriculumTracks.id))
    .leftJoin(questions, eq(questions.subjectId, subjects.id))
    .leftJoin(questionSets, eq(questionSets.subjectId, subjects.id))
    .where(eq(subjects.trackId, track.id))
    .groupBy(
      subjects.id,
      subjects.slug,
      subjects.title,
      subjects.description,
      subjects.sortOrder,
      curriculumTracks.slug,
      curriculumTracks.title,
    )
    .orderBy(asc(subjects.sortOrder));

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    title: r.title,
    description: r.description,
    sortOrder: r.sortOrder,
    questionCount: r.questionCount ?? 0,
    setCount: r.setCount ?? 0,
    track: { slug: r.trackSlug, title: r.trackTitle },
  }));
}

export async function listSetsForSubject(subjectSlug: string) {
  const db = getDb();
  return db
    .select({
      id: questionSets.id,
      title: questionSets.title,
      targetCount: questionSets.targetCount,
      createdAt: questionSets.createdAt,
      subjectSlug: subjects.slug,
      subjectTitle: subjects.title,
    })
    .from(questionSets)
    .innerJoin(subjects, eq(questionSets.subjectId, subjects.id))
    .where(eq(subjects.slug, subjectSlug))
    .orderBy(sql`${questionSets.createdAt} desc`);
}

export async function createPracticeSetFromQuestions(input: {
  subjectId: string;
  agencyId: string | null;
  questionIds: string[];
  title: string;
}) {
  const uniqueIds = [...new Set(input.questionIds)];
  if (uniqueIds.length === 0) {
    throw new Error("No questions for practice set");
  }
  if (uniqueIds.length > 200) {
    throw new Error("Too many questions");
  }

  const db = getDb();
  const rows = await db
    .select({
      id: questions.id,
      subjectId: questions.subjectId,
      agencyId: questions.agencyId,
    })
    .from(questions)
    .where(inArray(questions.id, uniqueIds));

  if (rows.length !== uniqueIds.length) {
    throw new Error("Some questions were not found");
  }
  const mixedSubject = rows.some((r) => r.subjectId !== input.subjectId);
  if (mixedSubject) {
    throw new Error("Mixed subjects in practice set");
  }
  const setAgency = input.agencyId ?? null;
  const mixedAgency = rows.some((r) => (r.agencyId ?? null) !== setAgency);
  if (mixedAgency) {
    throw new Error("Mixed agencies in practice set");
  }

  const [set] = await db
    .insert(questionSets)
    .values({
      subjectId: input.subjectId,
      agencyId: input.agencyId,
      title: input.title,
      targetCount: uniqueIds.length,
      status: "ready",
    })
    .returning();

  await db.insert(questionSetItems).values(
    uniqueIds.map((questionId, index) => ({
      setId: set.id,
      questionId,
      ordinal: index + 1,
    })),
  );

  return { setId: set.id, questionCount: uniqueIds.length };
}

export async function startExamAttempt(input: {
  setId: string;
  sessionId: string;
}) {
  if (input.sessionId.length > 64) {
    throw new Error("Invalid session");
  }

  const db = getDb();
  const { subjectId, agencyId } = await assertSetScope(input.setId);

  const [set] = await db
    .select()
    .from(questionSets)
    .where(
      and(
        eq(questionSets.id, input.setId),
        eq(questionSets.subjectId, subjectId),
      ),
    )
    .limit(1);

  if (!set) {
    throw new Error("Set not found");
  }

  const items = await db
    .select({
      ordinal: questionSetItems.ordinal,
      questionId: questions.id,
      stem: questions.stem,
      choices: questions.choices,
      imageUrl: questions.imageUrl,
      svgCode: questions.svgCode,
      topic: questions.topic,
    })
    .from(questionSetItems)
    .innerJoin(questions, eq(questionSetItems.questionId, questions.id))
    .where(eq(questionSetItems.setId, input.setId))
    .orderBy(asc(questionSetItems.ordinal));

  if (items.length === 0 || items.length > 200) {
    throw new Error("Invalid set size");
  }

  // Resume: ถ้ามีรอบ in_progress ของชุด+เซสชันเดิม อย่าสร้างใหม่ทับคำตอบ
  const [existing] = await db
    .select({ id: examAttempts.id })
    .from(examAttempts)
    .where(
      and(
        eq(examAttempts.setId, input.setId),
        eq(examAttempts.anonymousSessionId, input.sessionId),
        eq(examAttempts.status, "in_progress"),
      ),
    )
    .orderBy(desc(examAttempts.createdAt))
    .limit(1);

  if (existing) {
    return getExamSession(existing.id, input.sessionId);
  }

  const [attempt] = await db
    .insert(examAttempts)
    .values({
      subjectId,
      agencyId,
      setId: input.setId,
      anonymousSessionId: input.sessionId,
      totalQuestions: items.length,
      status: "in_progress",
    })
    .returning();

  await db.insert(attemptAnswers).values(
    items.map((item) => ({
      attemptId: attempt.id,
      questionId: item.questionId,
      selectedKey: null,
      isCorrect: null,
    })),
  );

  return getExamSession(attempt.id, input.sessionId);
}

export async function getExamSession(attemptId: string, sessionId: string) {
  const db = getDb();
  const [attempt] = await db
    .select()
    .from(examAttempts)
    .where(eq(examAttempts.id, attemptId))
    .limit(1);

  if (!attempt || attempt.anonymousSessionId !== sessionId) {
    throw new Error("Attempt not found");
  }
  if (attempt.status === "submitted") {
    throw new Error("Attempt already submitted");
  }

  const subject = await getSubjectById(attempt.subjectId);
  const [set] = await db
    .select()
    .from(questionSets)
    .where(eq(questionSets.id, attempt.setId))
    .limit(1);

  const items = await db
    .select({
      ordinal: questionSetItems.ordinal,
      questionId: questions.id,
      stem: questions.stem,
      choices: questions.choices,
      imageUrl: questions.imageUrl,
      svgCode: questions.svgCode,
      topic: questions.topic,
    })
    .from(questionSetItems)
    .innerJoin(questions, eq(questionSetItems.questionId, questions.id))
    .where(eq(questionSetItems.setId, attempt.setId))
    .orderBy(asc(questionSetItems.ordinal));

  const answers = await db
    .select()
    .from(attemptAnswers)
    .where(eq(attemptAnswers.attemptId, attemptId));

  const savedAnswers: Record<string, string | null | undefined> = {};
  const savedTimes: Record<string, number | null | undefined> = {};
  for (const a of answers) {
    savedAnswers[a.questionId] = a.selectedKey;
    savedTimes[a.questionId] = a.timeSpentSec;
  }

  return {
    attemptId: attempt.id,
    subject: {
      id: subject!.id,
      slug: subject!.slug,
      title: subject!.title,
    },
    setId: attempt.setId,
    title: set?.title ?? "ชุดข้อสอบ",
    totalQuestions: attempt.totalQuestions,
    status: attempt.status,
    questions: items.map((item) => ({
      id: item.questionId,
      ordinal: item.ordinal,
      stem: item.stem,
      choices: item.choices,
      media: {
        imageUrl: item.imageUrl ?? undefined,
        svgCode: item.svgCode ?? undefined,
      },
      topic: item.topic,
    })),
    savedAnswers,
    savedTimes,
  } satisfies ExamSessionPayload;
}

function normalizeChoiceKey(key: string | null | undefined): string | null {
  if (key == null) {
    return null;
  }
  const trimmed = key.trim().toUpperCase();
  return trimmed.length > 0 ? trimmed : null;
}

export async function saveDraftAnswers(
  attemptId: string,
  sessionId: string,
  answers: Array<{
    questionId: string;
    selectedKey: string | null;
    timeSpentSec?: number | null;
  }>,
) {
  const db = getDb();
  const [attempt] = await db
    .select()
    .from(examAttempts)
    .where(eq(examAttempts.id, attemptId))
    .limit(1);

  if (!attempt || attempt.anonymousSessionId !== sessionId) {
    throw new Error("Attempt not found");
  }
  if (attempt.status !== "in_progress") {
    throw new Error("Attempt not in progress");
  }

  if (answers.length === 0) {
    return { ok: true };
  }

  // Deduplicate by questionId (last write wins) and batch upsert in a single query
  const byQuestionId = new Map<
    string,
    { selectedKey: string | null; timeSpentSec: number | null }
  >();
  for (const answer of answers) {
    byQuestionId.set(answer.questionId, {
      selectedKey: normalizeChoiceKey(answer.selectedKey),
      timeSpentSec: answer.timeSpentSec ?? null,
    });
  }

  const now = new Date();
  const values = [...byQuestionId.entries()].map(([questionId, data]) => ({
    attemptId,
    questionId,
    selectedKey: data.selectedKey,
    timeSpentSec: data.timeSpentSec,
    updatedAt: now,
  }));

  await db
    .insert(attemptAnswers)
    .values(values)
    .onConflictDoUpdate({
      target: [attemptAnswers.attemptId, attemptAnswers.questionId],
      set: {
        selectedKey: sql`excluded.selected_key`,
        timeSpentSec: sql`coalesce(excluded.time_spent_sec, ${attemptAnswers.timeSpentSec})`,
        updatedAt: now,
      },
    });

  return { ok: true };
}

export async function submitExamAttempt(
  attemptId: string,
  sessionId: string,
  submittedAnswers?: Array<{
    questionId: string;
    selectedKey: string | null;
    timeSpentSec?: number | null;
  }>,
) {
  const db = getDb();
  const [attempt] = await db
    .select()
    .from(examAttempts)
    .where(eq(examAttempts.id, attemptId))
    .limit(1);

  if (!attempt || attempt.anonymousSessionId !== sessionId) {
    throw new Error("Attempt not found");
  }
  if (attempt.status === "submitted") {
    return getExamResult(attemptId, sessionId);
  }

  const submittedMap = new Map<
    string,
    { selectedKey: string | null; timeSpentSec?: number | null }
  >();
  if (submittedAnswers && submittedAnswers.length > 0) {
    for (const ans of submittedAnswers) {
      submittedMap.set(ans.questionId, {
        selectedKey: normalizeChoiceKey(ans.selectedKey),
        timeSpentSec: ans.timeSpentSec,
      });
    }
  }

  const [agencyRow, rows] = await Promise.all([
    attempt.agencyId
      ? db
          .select({ slug: agencies.slug })
          .from(agencies)
          .where(eq(agencies.id, attempt.agencyId))
          .limit(1)
          .then((r) => r[0] ?? null)
      : Promise.resolve(null),
    db
      .select({
        answerId: attemptAnswers.id,
        questionId: questions.id,
        subjectId: questions.subjectId,
        selectedKey: attemptAnswers.selectedKey,
        correctKey: questions.correctKey,
        stem: questions.stem,
        choices: questions.choices,
        explanation: questions.explanation,
        imageUrl: questions.imageUrl,
        svgCode: questions.svgCode,
        topic: questions.topic,
        tags: questions.tags,
        timeSpentSec: attemptAnswers.timeSpentSec,
        ordinal: questionSetItems.ordinal,
      })
      .from(attemptAnswers)
      .innerJoin(questions, eq(attemptAnswers.questionId, questions.id))
      .innerJoin(questionSetItems, eq(questionSetItems.questionId, questions.id))
      .where(
        and(
          eq(attemptAnswers.attemptId, attemptId),
          eq(questionSetItems.setId, attempt.setId),
        ),
      )
      .orderBy(asc(questionSetItems.ordinal)),
  ]);

  const departmentCode = agencyRow?.slug ?? null;

  // Pre-resolve any missing syllabus categories in 1 batch query
  const metas = rows.map((row) =>
    mergeQuestionMeta({ topic: row.topic, tags: row.tags }),
  );
  const missingCatIds = metas
    .filter((m) => !m.category && m.syllabusItemId != null)
    .map((m) => m.syllabusItemId as number);
  const categoryMap = await resolveCategoriesBySyllabusIds(
    db,
    attempt.agencyId,
    missingCatIds,
  );

  let correctCount = 0;
  const now = new Date();
  const gradedRows = [];
  const answerUpsertValues = [];

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const meta = metas[i];
    const override = submittedMap.get(row.questionId);
    const finalSelectedKey =
      override !== undefined
        ? override.selectedKey
        : normalizeChoiceKey(row.selectedKey);
    const finalTimeSpentSec =
      override?.timeSpentSec != null ? override.timeSpentSec : row.timeSpentSec;
    const normalizedCorrectKey = normalizeChoiceKey(row.correctKey);
    const isCorrect =
      finalSelectedKey != null &&
      normalizedCorrectKey != null &&
      finalSelectedKey === normalizedCorrectKey;
    if (isCorrect) {
      correctCount += 1;
    }

    const category =
      meta.category ??
      (meta.syllabusItemId != null
        ? (categoryMap.get(meta.syllabusItemId) ?? null)
        : null);

    answerUpsertValues.push({
      attemptId,
      questionId: row.questionId,
      selectedKey: finalSelectedKey,
      isCorrect,
      timeSpentSec: finalTimeSpentSec,
      syllabusItemId: meta.syllabusItemId,
      category: category ?? undefined,
      updatedAt: now,
    });

    gradedRows.push({
      questionId: row.questionId,
      subjectId: row.subjectId,
      isCorrect,
      selectedKey: finalSelectedKey,
      timeSpentSec: finalTimeSpentSec,
      syllabusItemId: meta.syllabusItemId,
      category,
    });
  }

  // Batch write attempt_answers + mastery/wrong items + central bank tags + exam_attempts status
  await Promise.all([
    answerUpsertValues.length > 0
      ? db
          .insert(attemptAnswers)
          .values(answerUpsertValues)
          .onConflictDoUpdate({
            target: [attemptAnswers.attemptId, attemptAnswers.questionId],
            set: {
              selectedKey: sql`excluded.selected_key`,
              isCorrect: sql`excluded.is_correct`,
              timeSpentSec: sql`coalesce(excluded.time_spent_sec, ${attemptAnswers.timeSpentSec})`,
              syllabusItemId: sql`excluded.syllabus_item_id`,
              category: sql`coalesce(excluded.category, ${attemptAnswers.category})`,
              updatedAt: now,
            },
          })
      : Promise.resolve(),
    recordGradedAttempt(db, {
      anonymousSessionId: sessionId,
      attemptId,
      agencyId: attempt.agencyId,
      departmentCode,
      rows: gradedRows,
    }),
    ensureQuestionsTaggedInCentralBank(gradedRows.map((r) => r.questionId)),
    db
      .update(examAttempts)
      .set({
        status: "submitted",
        correctCount,
        submittedAt: now,
      })
      .where(eq(examAttempts.id, attemptId)),
  ]);

  return getExamResult(attemptId, sessionId);
}

export async function getExamResult(
  attemptId: string,
  sessionId: string,
): Promise<ExamResultPayload> {
  const db = getDb();
  const [attempt] = await db
    .select()
    .from(examAttempts)
    .where(eq(examAttempts.id, attemptId))
    .limit(1);

  if (!attempt || attempt.anonymousSessionId !== sessionId) {
    throw new Error("Attempt not found");
  }
  if (attempt.status !== "submitted" || attempt.correctCount == null) {
    throw new Error("Attempt not submitted");
  }

  const subject = await getSubjectById(attempt.subjectId);

  const rows = await db
    .select({
      questionId: questions.id,
      ordinal: questionSetItems.ordinal,
      selectedKey: attemptAnswers.selectedKey,
      correctKey: questions.correctKey,
      isCorrect: attemptAnswers.isCorrect,
      stem: questions.stem,
      choices: questions.choices,
      explanation: questions.explanation,
      imageUrl: questions.imageUrl,
      svgCode: questions.svgCode,
      topic: questions.topic,
      tags: questions.tags,
      timeSpentSec: attemptAnswers.timeSpentSec,
      syllabusItemId: attemptAnswers.syllabusItemId,
      category: attemptAnswers.category,
    })
    .from(attemptAnswers)
    .innerJoin(questions, eq(attemptAnswers.questionId, questions.id))
    .innerJoin(questionSetItems, eq(questionSetItems.questionId, questions.id))
    .where(
      and(
        eq(attemptAnswers.attemptId, attemptId),
        eq(questionSetItems.setId, attempt.setId),
      ),
    )
    .orderBy(asc(questionSetItems.ordinal));

  const total = attempt.totalQuestions;
  const correctCount = attempt.correctCount;

  return {
    attemptId,
    subject: {
      id: subject!.id,
      slug: subject!.slug,
      title: subject!.title,
    },
    totalQuestions: total,
    correctCount,
    scorePercent: Math.round((correctCount / total) * 100),
    submittedAt: attempt.submittedAt!.toISOString(),
    answers: rows.map((r) => {
      const meta = mergeQuestionMeta({ topic: r.topic, tags: r.tags });
      return {
        questionId: r.questionId,
        ordinal: r.ordinal,
        selectedKey: r.selectedKey,
        correctKey: r.correctKey,
        isCorrect: Boolean(r.isCorrect),
        stem: r.stem,
        choices: r.choices,
        explanation: r.explanation,
        topicTitle: meta.topicTitle,
        legalOrStandardRef: meta.legalOrStandardRef,
        syllabusItemId: r.syllabusItemId ?? meta.syllabusItemId,
        category: r.category ?? meta.category,
        timeSpentSec: r.timeSpentSec,
        media: {
          imageUrl: r.imageUrl ?? undefined,
          svgCode: r.svgCode ?? undefined,
        },
      };
    }),
  };
}