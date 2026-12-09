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
  resolveCategoryForQuestion,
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

  for (const answer of answers) {
    const patch: Record<string, unknown> = {
      selectedKey: answer.selectedKey,
      updatedAt: new Date(),
    };
    if (answer.timeSpentSec != null) {
      patch.timeSpentSec = answer.timeSpentSec;
    }
    await db
      .update(attemptAnswers)
      .set(patch)
      .where(
        and(
          eq(attemptAnswers.attemptId, attemptId),
          eq(attemptAnswers.questionId, answer.questionId),
        ),
      );
  }

  return { ok: true };
}

export async function submitExamAttempt(attemptId: string, sessionId: string) {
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

  let departmentCode: string | null = null;
  if (attempt.agencyId) {
    const [agency] = await db
      .select({ slug: agencies.slug })
      .from(agencies)
      .where(eq(agencies.id, attempt.agencyId))
      .limit(1);
    departmentCode = agency?.slug ?? null;
  }

  const rows = await db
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
    .orderBy(asc(questionSetItems.ordinal));

  let correctCount = 0;
  const gradedRows = [];
  for (const row of rows) {
    const isCorrect =
      row.selectedKey != null && row.selectedKey === row.correctKey;
    if (isCorrect) {
      correctCount += 1;
    }
    const meta = mergeQuestionMeta({ topic: row.topic, tags: row.tags });
    let category = meta.category;
    if (!category && meta.syllabusItemId != null && attempt.agencyId) {
      category = await resolveCategoryForQuestion(
        db,
        attempt.agencyId,
        meta.syllabusItemId,
      );
    }
    await db
      .update(attemptAnswers)
      .set({
        isCorrect,
        syllabusItemId: meta.syllabusItemId,
        category: category ?? undefined,
      })
      .where(eq(attemptAnswers.id, row.answerId));

    gradedRows.push({
      questionId: row.questionId,
      subjectId: row.subjectId,
      isCorrect,
      selectedKey: row.selectedKey,
      timeSpentSec: row.timeSpentSec,
      syllabusItemId: meta.syllabusItemId,
      category,
    });
  }

  await recordGradedAttempt(db, {
    anonymousSessionId: sessionId,
    attemptId,
    agencyId: attempt.agencyId,
    departmentCode,
    rows: gradedRows,
  });

  // After finishing an exam, keep all items tagged in the central question bank
  // for reuse by the same user and others (with answer + explanation stored).
  await ensureQuestionsTaggedInCentralBank(
    gradedRows.map((r) => r.questionId),
  );

  const submittedAt = new Date();
  await db
    .update(examAttempts)
    .set({
      status: "submitted",
      correctCount,
      submittedAt,
    })
    .where(eq(examAttempts.id, attemptId));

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