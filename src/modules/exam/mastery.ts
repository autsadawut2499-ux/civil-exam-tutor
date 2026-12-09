import "server-only";

import { and, eq } from "drizzle-orm";

import type { GuidelinesDb } from "@/modules/exam-guidelines/store";
import {
  examSyllabusItems,
  userQuestionAttempts,
  userQuestionMastery,
  wrongQuestionItems,
} from "@/db/schema";

import type { SyllabusCategoryValue } from "./question-meta";

export const RETRY_MASTER_CONSECUTIVE = 2;

type GradedRow = {
  questionId: string;
  subjectId: string;
  isCorrect: boolean;
  selectedKey: string | null;
  timeSpentSec: number | null;
  syllabusItemId: number | null;
  category: SyllabusCategoryValue | null;
};

export async function resolveCategoryForQuestion(
  db: GuidelinesDb,
  agencyId: string | null,
  syllabusItemId: number | null,
): Promise<SyllabusCategoryValue | null> {
  if (!agencyId || syllabusItemId == null) {
    return null;
  }
  const [row] = await db
    .select({ category: examSyllabusItems.category })
    .from(examSyllabusItems)
    .where(
      and(
        eq(examSyllabusItems.agencyId, agencyId),
        eq(examSyllabusItems.syllabusItemId, syllabusItemId),
        eq(examSyllabusItems.kind, "topic"),
      ),
    )
    .limit(1);
  return (row?.category as SyllabusCategoryValue) ?? null;
}

export async function recordGradedAttempt(
  db: GuidelinesDb,
  input: {
    anonymousSessionId: string;
    attemptId: string;
    agencyId: string | null;
    departmentCode: string | null;
    rows: GradedRow[];
  },
) {
  for (const row of input.rows) {
    const category =
      row.category ??
      (await resolveCategoryForQuestion(
        db,
        input.agencyId,
        row.syllabusItemId,
      ));

    await db
      .insert(userQuestionAttempts)
      .values({
        anonymousSessionId: input.anonymousSessionId,
        attemptId: input.attemptId,
        questionId: row.questionId,
        agencyId: input.agencyId,
        departmentCode: input.departmentCode,
        syllabusItemId: row.syllabusItemId,
        category: category ?? undefined,
        selectedKey: row.selectedKey,
        isCorrect: row.isCorrect,
        timeSpentSec: row.timeSpentSec,
      })
      .onConflictDoUpdate({
        target: [
          userQuestionAttempts.attemptId,
          userQuestionAttempts.questionId,
        ],
        set: {
          selectedKey: row.selectedKey,
          isCorrect: row.isCorrect,
          timeSpentSec: row.timeSpentSec,
          category: category ?? undefined,
          syllabusItemId: row.syllabusItemId,
        },
      });

    const [existing] = await db
      .select()
      .from(userQuestionMastery)
      .where(
        and(
          eq(userQuestionMastery.anonymousSessionId, input.anonymousSessionId),
          eq(userQuestionMastery.questionId, row.questionId),
        ),
      )
      .limit(1);

    const attemptCount = (existing?.attemptCount ?? 0) + 1;
    const correctCount = (existing?.correctCount ?? 0) + (row.isCorrect ? 1 : 0);
    const consecutiveCorrect = row.isCorrect
      ? (existing?.consecutiveCorrect ?? 0) + 1
      : 0;
    const totalTime =
      (existing?.totalTimeSpentSec ?? 0) + (row.timeSpentSec ?? 0);
    let needsRetry = true;
    if (row.isCorrect && consecutiveCorrect >= RETRY_MASTER_CONSECUTIVE) {
      needsRetry = false;
    } else if (row.isCorrect) {
      needsRetry = existing?.needsRetry ?? true;
    }

    if (existing) {
      await db
        .update(userQuestionMastery)
        .set({
          attemptCount,
          correctCount,
          consecutiveCorrect,
          needsRetry,
          totalTimeSpentSec: totalTime,
          lastIsCorrect: row.isCorrect,
          category: category ?? existing.category,
          syllabusItemId: row.syllabusItemId ?? existing.syllabusItemId,
          departmentCode: input.departmentCode ?? existing.departmentCode,
          agencyId: input.agencyId ?? existing.agencyId,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(userQuestionMastery.anonymousSessionId, input.anonymousSessionId),
            eq(userQuestionMastery.questionId, row.questionId),
          ),
        );
    } else {
      await db.insert(userQuestionMastery).values({
        anonymousSessionId: input.anonymousSessionId,
        questionId: row.questionId,
        agencyId: input.agencyId,
        departmentCode: input.departmentCode,
        syllabusItemId: row.syllabusItemId,
        category: category ?? undefined,
        attemptCount,
        correctCount,
        consecutiveCorrect,
        needsRetry,
        totalTimeSpentSec: totalTime,
        lastIsCorrect: row.isCorrect,
      });
    }

    if (!row.isCorrect) {
      const [openWrong] = await db
        .select({ id: wrongQuestionItems.id })
        .from(wrongQuestionItems)
        .where(
          and(
            eq(wrongQuestionItems.anonymousSessionId, input.anonymousSessionId),
            eq(wrongQuestionItems.questionId, row.questionId),
            eq(wrongQuestionItems.status, "open"),
          ),
        )
        .limit(1);
      if (openWrong) {
        await db
          .update(wrongQuestionItems)
          .set({
            needsRetry: true,
            correctStreak: 0,
            syllabusItemId: row.syllabusItemId ?? undefined,
            category: category ?? undefined,
          })
          .where(eq(wrongQuestionItems.id, openWrong.id));
        continue;
      }
      await db.insert(wrongQuestionItems).values({
        attemptId: input.attemptId,
        subjectId: row.subjectId,
        agencyId: input.agencyId,
        questionId: row.questionId,
        anonymousSessionId: input.anonymousSessionId,
        status: "open",
        needsRetry: true,
        correctStreak: 0,
        syllabusItemId: row.syllabusItemId,
        category: category ?? undefined,
      });
    } else if (consecutiveCorrect >= RETRY_MASTER_CONSECUTIVE) {
      await db
        .update(wrongQuestionItems)
        .set({
          status: "mastered",
          needsRetry: false,
          correctStreak: consecutiveCorrect,
        })
        .where(
          and(
            eq(wrongQuestionItems.anonymousSessionId, input.anonymousSessionId),
            eq(wrongQuestionItems.questionId, row.questionId),
            eq(wrongQuestionItems.status, "open"),
          ),
        );
    } else if (row.isCorrect) {
      await db
        .update(wrongQuestionItems)
        .set({ correctStreak: consecutiveCorrect, needsRetry: true })
        .where(
          and(
            eq(wrongQuestionItems.anonymousSessionId, input.anonymousSessionId),
            eq(wrongQuestionItems.questionId, row.questionId),
            eq(wrongQuestionItems.status, "open"),
          ),
        );
    }
  }
}