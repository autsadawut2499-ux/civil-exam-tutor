import "server-only";

import { and, desc, eq, inArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import {
  agencies,
  attemptAnswers,
  examAttempts,
  learnerProfiles,
  questionSets,
  subjects,
  wrongQuestionItems,
} from "@/db/schema";
import type {
  LearnerBootstrapResponse,
  LearnerHistoryRow,
  LearnerPreferences,
} from "@/types/learner";

function asPrefText(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  return value;
}

function normalizePrefs(raw: Record<string, unknown> | null): LearnerPreferences {
  if (!raw || typeof raw !== "object") {
    return {};
  }
  const prefs = { ...raw } as LearnerPreferences & Record<string, unknown>;

  /* บังคับฟิลด์โปรไฟล์เป็น string ว่างแทน null/undefined ที่ทำให้ UI พัง */
  const profileKeys = [
    "profileName",
    "profilePhone",
    "profilePhotoDataUrl",
    "profileHouseNo",
    "profileVillage",
    "profileSubdistrict",
    "profileDistrict",
    "profileProvince",
  ] as const;

  for (const key of profileKeys) {
    const text = asPrefText(prefs[key]);
    if (text !== undefined) {
      prefs[key] = text;
    } else if (key in prefs && prefs[key] == null) {
      prefs[key] = "";
    }
  }

  return prefs;
}

export async function getOrCreateLearnerProfile(
  anonymousSessionId: string,
  userKey: string,
  localPrefs?: LearnerPreferences,
) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(learnerProfiles)
    .where(eq(learnerProfiles.anonymousSessionId, anonymousSessionId))
    .limit(1);

  if (existing) {
    if (existing.userKey !== userKey) {
      await db
        .update(learnerProfiles)
        .set({ userKey, updatedAt: new Date() })
        .where(eq(learnerProfiles.anonymousSessionId, anonymousSessionId));
    }
    if (localPrefs && Object.keys(localPrefs).length > 0) {
      const merged = {
        ...normalizePrefs(existing.preferences),
        ...localPrefs,
      };
      await db
        .update(learnerProfiles)
        .set({ preferences: merged, updatedAt: new Date() })
        .where(eq(learnerProfiles.anonymousSessionId, anonymousSessionId));
      return { ...existing, userKey, preferences: merged };
    }
    return existing;
  }

  const [created] = await db
    .insert(learnerProfiles)
    .values({
      anonymousSessionId,
      userKey,
      preferences: localPrefs ?? {},
    })
    .onConflictDoUpdate({
      target: learnerProfiles.anonymousSessionId,
      set: { updatedAt: new Date() },
    })
    .returning();
  return created;
}

export async function updateLearnerPreferences(
  anonymousSessionId: string,
  patch: LearnerPreferences,
) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(learnerProfiles)
    .where(eq(learnerProfiles.anonymousSessionId, anonymousSessionId))
    .limit(1);

  if (!row) {
    return null;
  }

  const merged = { ...normalizePrefs(row.preferences), ...patch };
  const [updated] = await db
    .update(learnerProfiles)
    .set({ preferences: merged, updatedAt: new Date() })
    .where(eq(learnerProfiles.anonymousSessionId, anonymousSessionId))
    .returning();
  return updated;
}

async function findInProgressAttempt(anonymousSessionId: string) {
  const db = getDb();
  const [attempt] = await db
    .select({
      attemptId: examAttempts.id,
      setTitle: questionSets.title,
      subjectTitle: subjects.title,
    })
    .from(examAttempts)
    .innerJoin(questionSets, eq(examAttempts.setId, questionSets.id))
    .innerJoin(subjects, eq(examAttempts.subjectId, subjects.id))
    .where(
      and(
        eq(examAttempts.anonymousSessionId, anonymousSessionId),
        eq(examAttempts.status, "in_progress"),
      ),
    )
    .orderBy(desc(examAttempts.createdAt))
    .limit(1);
  return attempt ?? null;
}

export async function buildLearnerBootstrap(
  anonymousSessionId: string,
  userKey: string,
  localPrefs?: LearnerPreferences,
): Promise<LearnerBootstrapResponse> {
  const profile = await getOrCreateLearnerProfile(
    anonymousSessionId,
    userKey,
    localPrefs,
  );
  const db = getDb();

  const [wrongRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(wrongQuestionItems)
    .where(
      and(
        eq(wrongQuestionItems.anonymousSessionId, anonymousSessionId),
        eq(wrongQuestionItems.status, "open"),
      ),
    );

  const inProgress = await findInProgressAttempt(anonymousSessionId);
  const prefs = normalizePrefs(profile.preferences);

  return {
    userKey: profile.userKey,
    anonymousSessionId,
    preferences: prefs,
    wrongOpenCount: wrongRow?.count ?? 0,
    inProgressAttempt: inProgress
      ? {
          attemptId: inProgress.attemptId,
          setTitle: inProgress.setTitle,
          subjectTitle: inProgress.subjectTitle,
        }
      : null,
  };
}

export async function listLearnerExamHistory(
  anonymousSessionId: string,
  limit = 30,
): Promise<LearnerHistoryRow[]> {
  const db = getDb();
  const rows = await db
    .select({
      attemptId: examAttempts.id,
      setTitle: questionSets.title,
      subjectTitle: subjects.title,
      agencyTitle: agencies.title,
      totalQuestions: examAttempts.totalQuestions,
      correctCount: examAttempts.correctCount,
      status: examAttempts.status,
      submittedAt: examAttempts.submittedAt,
      createdAt: examAttempts.createdAt,
    })
    .from(examAttempts)
    .innerJoin(questionSets, eq(examAttempts.setId, questionSets.id))
    .innerJoin(subjects, eq(examAttempts.subjectId, subjects.id))
    .leftJoin(agencies, eq(examAttempts.agencyId, agencies.id))
    .where(eq(examAttempts.anonymousSessionId, anonymousSessionId))
    .orderBy(desc(examAttempts.createdAt))
    .limit(limit);

  const openIds = rows
    .filter((r) => r.status === "in_progress")
    .map((r) => r.attemptId);
  const answeredByAttempt = new Map<string, number>();
  if (openIds.length > 0) {
    const counts = await db
      .select({
        attemptId: attemptAnswers.attemptId,
        answered: sql<number>`count(*)::int`,
      })
      .from(attemptAnswers)
      .where(
        and(
          inArray(attemptAnswers.attemptId, openIds),
          sql`${attemptAnswers.selectedKey} is not null`,
        ),
      )
      .groupBy(attemptAnswers.attemptId);
    for (const row of counts) {
      answeredByAttempt.set(row.attemptId, Number(row.answered) || 0);
    }
  }

  return rows.map((r) => ({
    attemptId: r.attemptId,
    setTitle: r.setTitle,
    subjectTitle: r.subjectTitle,
    agencyTitle: r.agencyTitle,
    totalQuestions: r.totalQuestions,
    correctCount: r.correctCount,
    answeredCount:
      r.status === "in_progress"
        ? (answeredByAttempt.get(r.attemptId) ?? 0)
        : r.totalQuestions,
    status: r.status,
    submittedAt: r.submittedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
}