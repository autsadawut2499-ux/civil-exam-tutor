import "server-only";

import { and, eq, inArray, sql } from "drizzle-orm";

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

export async function resolveCategoriesBySyllabusIds(
  db: GuidelinesDb,
  agencyId: string | null,
  syllabusItemIds: number[],
): Promise<Map<number, SyllabusCategoryValue>> {
  const map = new Map<number, SyllabusCategoryValue>();
  if (!agencyId || syllabusItemIds.length === 0) {
    return map;
  }
  const uniqueIds = [...new Set(syllabusItemIds)];
  const rows = await db
    .select({
      syllabusItemId: examSyllabusItems.syllabusItemId,
      category: examSyllabusItems.category,
    })
    .from(examSyllabusItems)
    .where(
      and(
        eq(examSyllabusItems.agencyId, agencyId),
        inArray(examSyllabusItems.syllabusItemId, uniqueIds),
        eq(examSyllabusItems.kind, "topic"),
      ),
    );
  for (const r of rows) {
    if (r.syllabusItemId != null && r.category) {
      map.set(r.syllabusItemId, r.category as SyllabusCategoryValue);
    }
  }
  return map;
}

export async function resolveCategoryForQuestion(
  db: GuidelinesDb,
  agencyId: string | null,
  syllabusItemId: number | null,
): Promise<SyllabusCategoryValue | null> {
  if (!agencyId || syllabusItemId == null) {
    return null;
  }
  const map = await resolveCategoriesBySyllabusIds(db, agencyId, [
    syllabusItemId,
  ]);
  return map.get(syllabusItemId) ?? null;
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
  if (input.rows.length === 0) {
    return;
  }

  const questionIds = [...new Set(input.rows.map((r) => r.questionId))];

  // 1. Pre-fetch missing categories, existing mastery, and open wrong items in parallel (3 queries total)
  const missingCatSyllabusIds = input.rows
    .filter((r) => !r.category && r.syllabusItemId != null)
    .map((r) => r.syllabusItemId as number);

  const [categoryMap, existingMasteryRows, existingWrongRows] =
    await Promise.all([
      resolveCategoriesBySyllabusIds(db, input.agencyId, missingCatSyllabusIds),
      db
        .select()
        .from(userQuestionMastery)
        .where(
          and(
            eq(
              userQuestionMastery.anonymousSessionId,
              input.anonymousSessionId,
            ),
            inArray(userQuestionMastery.questionId, questionIds),
          ),
        ),
      db
        .select({
          id: wrongQuestionItems.id,
          questionId: wrongQuestionItems.questionId,
        })
        .from(wrongQuestionItems)
        .where(
          and(
            eq(wrongQuestionItems.anonymousSessionId, input.anonymousSessionId),
            inArray(wrongQuestionItems.questionId, questionIds),
            eq(wrongQuestionItems.status, "open"),
          ),
        ),
    ]);

  const masteryByQuestion = new Map(
    existingMasteryRows.map((m) => [m.questionId, m]),
  );
  const openWrongByQuestion = new Map(
    existingWrongRows.map((w) => [w.questionId, w.id]),
  );

  const now = new Date();
  const attemptValues = [];
  const masteryValues = [];
  const newWrongValues = [];
  const resetWrongIds: string[] = [];
  const masteredWrongIds: string[] = [];
  const streakUpdates: Array<{ id: string; streak: number }> = [];

  for (const row of input.rows) {
    const category =
      row.category ??
      (row.syllabusItemId != null
        ? (categoryMap.get(row.syllabusItemId) ?? null)
        : null);

    attemptValues.push({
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
    });

    const existing = masteryByQuestion.get(row.questionId);
    const attemptCount = (existing?.attemptCount ?? 0) + 1;
    const correctCount =
      (existing?.correctCount ?? 0) + (row.isCorrect ? 1 : 0);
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

    masteryValues.push({
      anonymousSessionId: input.anonymousSessionId,
      questionId: row.questionId,
      agencyId: input.agencyId ?? existing?.agencyId ?? null,
      departmentCode: input.departmentCode ?? existing?.departmentCode ?? null,
      syllabusItemId: row.syllabusItemId ?? existing?.syllabusItemId ?? null,
      category: category ?? existing?.category ?? undefined,
      attemptCount,
      correctCount,
      consecutiveCorrect,
      needsRetry,
      totalTimeSpentSec: totalTime,
      lastIsCorrect: row.isCorrect,
      updatedAt: now,
    });

    const openWrongId = openWrongByQuestion.get(row.questionId);
    if (!row.isCorrect) {
      if (openWrongId) {
        resetWrongIds.push(openWrongId);
      } else {
        newWrongValues.push({
          attemptId: input.attemptId,
          subjectId: row.subjectId,
          agencyId: input.agencyId,
          questionId: row.questionId,
          anonymousSessionId: input.anonymousSessionId,
          status: "open" as const,
          needsRetry: true,
          correctStreak: 0,
          syllabusItemId: row.syllabusItemId,
          category: category ?? undefined,
        });
      }
    } else if (openWrongId) {
      if (consecutiveCorrect >= RETRY_MASTER_CONSECUTIVE) {
        masteredWrongIds.push(openWrongId);
      } else {
        streakUpdates.push({ id: openWrongId, streak: consecutiveCorrect });
      }
    }
  }

  // 2. Execute all batch writes in parallel!
  const writes: Promise<unknown>[] = [
    db
      .insert(userQuestionAttempts)
      .values(attemptValues)
      .onConflictDoUpdate({
        target: [
          userQuestionAttempts.attemptId,
          userQuestionAttempts.questionId,
        ],
        set: {
          selectedKey: sql`excluded.selected_key`,
          isCorrect: sql`excluded.is_correct`,
          timeSpentSec: sql`excluded.time_spent_sec`,
          category: sql`coalesce(excluded.category, ${userQuestionAttempts.category})`,
          syllabusItemId: sql`coalesce(excluded.syllabus_item_id, ${userQuestionAttempts.syllabusItemId})`,
        },
      }),
    db
      .insert(userQuestionMastery)
      .values(masteryValues)
      .onConflictDoUpdate({
        target: [
          userQuestionMastery.anonymousSessionId,
          userQuestionMastery.questionId,
        ],
        set: {
          attemptCount: sql`excluded.attempt_count`,
          correctCount: sql`excluded.correct_count`,
          consecutiveCorrect: sql`excluded.consecutive_correct`,
          needsRetry: sql`excluded.needs_retry`,
          totalTimeSpentSec: sql`excluded.total_time_spent_sec`,
          lastIsCorrect: sql`excluded.last_is_correct`,
          category: sql`coalesce(excluded.category, ${userQuestionMastery.category})`,
          syllabusItemId: sql`coalesce(excluded.syllabus_item_id, ${userQuestionMastery.syllabusItemId})`,
          departmentCode: sql`coalesce(excluded.department_code, ${userQuestionMastery.departmentCode})`,
          agencyId: sql`coalesce(excluded.agency_id, ${userQuestionMastery.agencyId})`,
          updatedAt: now,
        },
      }),
  ];

  if (newWrongValues.length > 0) {
    writes.push(db.insert(wrongQuestionItems).values(newWrongValues));
  }
  if (resetWrongIds.length > 0) {
    writes.push(
      db
        .update(wrongQuestionItems)
        .set({ needsRetry: true, correctStreak: 0 })
        .where(inArray(wrongQuestionItems.id, resetWrongIds)),
    );
  }
  if (masteredWrongIds.length > 0) {
    writes.push(
      db
        .update(wrongQuestionItems)
        .set({
          status: "mastered",
          needsRetry: false,
          correctStreak: RETRY_MASTER_CONSECUTIVE,
        })
        .where(inArray(wrongQuestionItems.id, masteredWrongIds)),
    );
  }
  if (streakUpdates.length > 0) {
    for (const u of streakUpdates) {
      writes.push(
        db
          .update(wrongQuestionItems)
          .set({ correctStreak: u.streak, needsRetry: true })
          .where(eq(wrongQuestionItems.id, u.id)),
      );
    }
  }

  await Promise.all(writes);
}
