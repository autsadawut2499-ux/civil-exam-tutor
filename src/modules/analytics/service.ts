import "server-only";

import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import {
  agencies,
  examAttempts,
  examSyllabusItems,
  questions,
  subjects,
  userQuestionAttempts,
  userQuestionMastery,
  wrongQuestionItems,
} from "@/db/schema";
import {
  readinessBandFromScore,
  READINESS_BAND_LABELS,
  SYLLABUS_CATEGORIES,
  SYLLABUS_CATEGORY_LABELS,
} from "@/modules/analytics/labels";
import type {
  AnalyticsDashboardPayload,
  CategoryAccuracyRow,
  SlowWrongSpot,
  SmartDrillResult,
  TopicMasteryRow,
  TrendPoint,
} from "@/types/analytics";
import type { SyllabusCategoryValue } from "@/modules/exam/question-meta";
import {
  createPracticeSetFromQuestions,
  startExamAttempt,
} from "@/modules/exam/service";
import { upsertAgencyForemanExamSubject } from "@/modules/subjects/repository";
import { getAgencyBySlugOrThrow } from "@/modules/exam-guidelines/store";

function percent(correct: number, total: number): number | null {
  if (total <= 0) {
    return null;
  }
  return Math.round((correct / total) * 100);
}

function topicStatus(
  accuracy: number | null,
  pendingRetry: number,
): TopicMasteryRow["status"] {
  if (pendingRetry > 0 && (accuracy == null || accuracy < 60)) {
    return "urgent";
  }
  if (pendingRetry > 0 || (accuracy != null && accuracy < 75)) {
    return "review";
  }
  if (accuracy != null && accuracy >= 75) {
    return "mastered";
  }
  return "review";
}

async function resolveAgency(
  sessionId: string,
  agencySlug?: string | null,
) {
  const db = getDb();
  if (agencySlug) {
    return getAgencyBySlugOrThrow(db, agencySlug);
  }
  const [top] = await db
    .select({
      agencyId: userQuestionAttempts.agencyId,
      count: sql<number>`count(*)::int`,
    })
    .from(userQuestionAttempts)
    .where(
      and(
        eq(userQuestionAttempts.anonymousSessionId, sessionId),
        sql`${userQuestionAttempts.agencyId} is not null`,
      ),
    )
    .groupBy(userQuestionAttempts.agencyId)
    .orderBy(desc(sql`count(*)`))
    .limit(1);

  if (!top?.agencyId) {
    return null;
  }
  const [agency] = await db
    .select()
    .from(agencies)
    .where(eq(agencies.id, top.agencyId))
    .limit(1);
  return agency ?? null;
}

export async function getAnalyticsDashboard(
  sessionId: string,
  options?: { agencySlug?: string | null },
): Promise<AnalyticsDashboardPayload> {
  const db = getDb();
  const agency = await resolveAgency(sessionId, options?.agencySlug);

  const attemptFilters = [eq(examAttempts.anonymousSessionId, sessionId)];
  const uqaFilters = [eq(userQuestionAttempts.anonymousSessionId, sessionId)];
  const masteryFilters = [
    eq(userQuestionMastery.anonymousSessionId, sessionId),
  ];
  const wrongFilters = [
    eq(wrongQuestionItems.anonymousSessionId, sessionId),
    eq(wrongQuestionItems.status, "open"),
    eq(wrongQuestionItems.needsRetry, true),
  ];

  if (agency) {
    attemptFilters.push(eq(examAttempts.agencyId, agency.id));
    uqaFilters.push(eq(userQuestionAttempts.agencyId, agency.id));
    masteryFilters.push(eq(userQuestionMastery.agencyId, agency.id));
    wrongFilters.push(eq(wrongQuestionItems.agencyId, agency.id));
  }

  const categoryAccuracy: CategoryAccuracyRow[] = [];
  let totalAttempted = 0;
  let totalCorrect = 0;

  for (const category of SYLLABUS_CATEGORIES) {
    const [row] = await db
      .select({
        attempted: sql<number>`count(*)::int`,
        correct: sql<number>`coalesce(sum(case when ${userQuestionAttempts.isCorrect} then 1 else 0 end), 0)::int`,
      })
      .from(userQuestionAttempts)
      .where(and(...uqaFilters, eq(userQuestionAttempts.category, category)));

    const attempted = row?.attempted ?? 0;
    const correct = row?.correct ?? 0;
    totalAttempted += attempted;
    totalCorrect += correct;
    categoryAccuracy.push({
      category,
      label: SYLLABUS_CATEGORY_LABELS[category],
      attempted,
      correct,
      accuracyPercent: percent(correct, attempted),
    });
  }

  const accuracyPercent = percent(totalCorrect, totalAttempted);

  let syllabusCoveragePercent: number | null = null;
  if (agency) {
    const [syllabusTotal] = await db
      .select({
        total: sql<number>`count(distinct ${examSyllabusItems.syllabusItemId})::int`,
      })
      .from(examSyllabusItems)
      .where(
        and(
          eq(examSyllabusItems.agencyId, agency.id),
          eq(examSyllabusItems.kind, "topic"),
        ),
      );

    const [syllabusDone] = await db
      .select({
        done: sql<number>`count(distinct ${userQuestionAttempts.syllabusItemId})::int`,
      })
      .from(userQuestionAttempts)
      .where(
        and(
          ...uqaFilters,
          sql`${userQuestionAttempts.syllabusItemId} is not null`,
        ),
      );

    syllabusCoveragePercent = percent(
      syllabusDone?.done ?? 0,
      syllabusTotal?.total ?? 0,
    );
  }

  const [wrongCountRow] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(wrongQuestionItems)
    .where(and(...wrongFilters));
  const pendingRetryCount = wrongCountRow?.n ?? 0;

  const [timeRow] = await db
    .select({
      avg: sql<number>`coalesce(avg(${userQuestionAttempts.timeSpentSec}), 0)::float`,
    })
    .from(userQuestionAttempts)
    .where(
      and(
        ...uqaFilters,
        sql`${userQuestionAttempts.timeSpentSec} is not null`,
      ),
    );
  const avgTimePerQuestionSec =
    timeRow?.avg && timeRow.avg > 0 ? Math.round(timeRow.avg) : null;

  const trendRows = await db
    .select({
      attemptId: examAttempts.id,
      submittedAt: examAttempts.submittedAt,
      correctCount: examAttempts.correctCount,
      totalQuestions: examAttempts.totalQuestions,
      agencyId: examAttempts.agencyId,
    })
    .from(examAttempts)
    .where(
      and(...attemptFilters, eq(examAttempts.status, "submitted")),
    )
    .orderBy(asc(examAttempts.submittedAt))
    .limit(24);

  const agencyTitles = new Map<string, string>();
  if (trendRows.some((r) => r.agencyId)) {
    const ids = [
      ...new Set(
        trendRows.map((r) => r.agencyId).filter(Boolean) as string[],
      ),
    ];
    if (ids.length > 0) {
      const agencyRows = await db
        .select({ id: agencies.id, slug: agencies.slug, title: agencies.title })
        .from(agencies)
        .where(inArray(agencies.id, ids));
      for (const a of agencyRows) {
        agencyTitles.set(a.id, a.title);
      }
    }
  }

  const trend: TrendPoint[] = trendRows
    .filter((r) => r.submittedAt && r.correctCount != null)
    .map((r) => ({
      attemptId: r.attemptId,
      submittedAt: r.submittedAt!.toISOString(),
      scorePercent: Math.round(
        ((r.correctCount ?? 0) / Math.max(1, r.totalQuestions)) * 100,
      ),
      departmentCode: agency?.slug ?? null,
      departmentTitle: r.agencyId
        ? (agencyTitles.get(r.agencyId) ?? null)
        : null,
    }));

  let trendDelta: number | null = null;
  if (trend.length >= 2) {
    const last = trend[trend.length - 1]!.scorePercent;
    const prev = trend.slice(0, -1);
  const prevAvg =
      prev.reduce((s, p) => s + p.scorePercent, 0) / prev.length;
    trendDelta = Math.round(last - prevAvg);
  }

  const retryFactor = Math.max(0, 100 - pendingRetryCount * 5);
  const readinessScore = Math.round(
    (accuracyPercent ?? 0) * 0.5 +
      (syllabusCoveragePercent ?? 0) * 0.3 +
      retryFactor * 0.2,
  );
  const readinessBand = readinessBandFromScore(readinessScore);

  const masteryAgg = await db
    .select({
      syllabusItemId: userQuestionMastery.syllabusItemId,
      category: userQuestionMastery.category,
      attempted: sql<number>`sum(${userQuestionMastery.attemptCount})::int`,
      correct: sql<number>`sum(${userQuestionMastery.correctCount})::int`,
      pendingRetry: sql<number>`sum(case when ${userQuestionMastery.needsRetry} then 1 else 0 end)::int`,
    })
    .from(userQuestionMastery)
    .where(
      and(
        ...masteryFilters,
        sql`${userQuestionMastery.syllabusItemId} is not null`,
      ),
    )
    .groupBy(
      userQuestionMastery.syllabusItemId,
      userQuestionMastery.category,
    );

  const syllabusIds = masteryAgg
    .map((r) => r.syllabusItemId)
    .filter((id): id is number => id != null);

  const titleBySyllabus = new Map<number, { title: string; category: string }>();
  if (agency && syllabusIds.length > 0) {
    const titles = await db
      .select({
        syllabusItemId: examSyllabusItems.syllabusItemId,
        title: examSyllabusItems.title,
        category: examSyllabusItems.category,
      })
      .from(examSyllabusItems)
      .where(
        and(
          eq(examSyllabusItems.agencyId, agency.id),
          inArray(examSyllabusItems.syllabusItemId, syllabusIds),
        ),
      );
    for (const t of titles) {
      titleBySyllabus.set(t.syllabusItemId, {
        title: t.title,
        category: t.category,
      });
    }
  }

  const topicMastery: TopicMasteryRow[] = masteryAgg
    .filter((r) => r.syllabusItemId != null)
    .map((r) => {
      const sid = r.syllabusItemId!;
      const meta = titleBySyllabus.get(sid);
      const acc = percent(r.correct ?? 0, r.attempted ?? 0);
      const pending = r.pendingRetry ?? 0;
      return {
        syllabusItemId: sid,
        title: meta?.title ?? `หัวข้อ ${sid}`,
        category: (r.category ??
          meta?.category ??
          null) as SyllabusCategoryValue | null,
        attempted: r.attempted ?? 0,
        correct: r.correct ?? 0,
        accuracyPercent: acc,
        pendingRetry: pending,
        status: topicStatus(acc, pending),
      };
    })
    .sort((a, b) => {
      if (a.status === "urgent" && b.status !== "urgent") {
        return -1;
      }
      if (b.status === "urgent" && a.status !== "urgent") {
        return 1;
      }
      return (a.accuracyPercent ?? 0) - (b.accuracyPercent ?? 0);
    })
    .slice(0, 40);

  const slowThreshold = Math.max(90, (avgTimePerQuestionSec ?? 60) * 1.5);
  const slowRows = await db
    .select({
      questionId: userQuestionAttempts.questionId,
      syllabusItemId: userQuestionAttempts.syllabusItemId,
      category: userQuestionAttempts.category,
      timeSpentSec: userQuestionAttempts.timeSpentSec,
      topic: questions.topic,
    })
    .from(userQuestionAttempts)
    .innerJoin(questions, eq(userQuestionAttempts.questionId, questions.id))
    .where(
      and(
        ...uqaFilters,
        eq(userQuestionAttempts.isCorrect, false),
        sql`${userQuestionAttempts.timeSpentSec} >= ${slowThreshold}`,
      ),
    )
    .orderBy(desc(userQuestionAttempts.timeSpentSec))
    .limit(8);

  const slowWrongSpots: SlowWrongSpot[] = slowRows.map((r) => ({
    questionId: r.questionId,
    syllabusItemId: r.syllabusItemId,
    topicTitle: r.topic,
    timeSpentSec: r.timeSpentSec ?? 0,
    category: r.category as SyllabusCategoryValue | null,
  }));

  return {
    sessionId,
    agency: agency
      ? { id: agency.id, slug: agency.slug, title: agency.title }
      : null,
    readinessScore,
    readinessBand,
    readinessLabel: READINESS_BAND_LABELS[readinessBand],
    accuracyPercent,
    syllabusCoveragePercent,
    pendingRetryCount,
    avgTimePerQuestionSec,
    trendDelta,
    categoryAccuracy,
    trend,
    topicMastery,
    slowWrongSpots,
  };
}

export async function startSmartWeakSpotDrill(
  sessionId: string,
  options?: { agencySlug?: string | null },
): Promise<SmartDrillResult> {
  const db = getDb();
  const dashboard = await getAnalyticsDashboard(sessionId, options);
  if (!dashboard.agency) {
    throw new Error("ยังไม่มีข้อมูลรายกรม — ลองทำชุดข้อสอบจากเมนูซ้อมสอบก่อน");
  }

  const agency = await getAgencyBySlugOrThrow(db, dashboard.agency.slug);

  const weakTopics = dashboard.topicMastery
    .filter((t) => t.status === "urgent" || t.status === "review")
    .slice(0, 6)
    .map((t) => t.syllabusItemId);

  const weakCategories = dashboard.categoryAccuracy
    .filter((c) => c.attempted > 0 && (c.accuracyPercent ?? 100) < 65)
    .sort((a, b) => (a.accuracyPercent ?? 0) - (b.accuracyPercent ?? 0))
    .map((c) => c.category)
    .slice(0, 2);

  const wrongRows = await db
    .select({
      questionId: wrongQuestionItems.questionId,
      subjectId: wrongQuestionItems.subjectId,
      syllabusItemId: wrongQuestionItems.syllabusItemId,
    })
    .from(wrongQuestionItems)
    .where(
      and(
        eq(wrongQuestionItems.anonymousSessionId, sessionId),
        eq(wrongQuestionItems.status, "open"),
        eq(wrongQuestionItems.needsRetry, true),
        eq(wrongQuestionItems.agencyId, agency.id),
      ),
    )
    .orderBy(desc(wrongQuestionItems.createdAt))
    .limit(20);

  const prioritizedIds: string[] = [];
  const topicSet = new Set(weakTopics);
  for (const row of wrongRows) {
    if (row.syllabusItemId && topicSet.has(row.syllabusItemId)) {
      prioritizedIds.push(row.questionId);
    }
  }
  for (const row of wrongRows) {
    if (!prioritizedIds.includes(row.questionId)) {
      prioritizedIds.push(row.questionId);
    }
  }

  if (prioritizedIds.length >= 3) {
    const subject = await upsertAgencyForemanExamSubject({
      slug: agency.slug,
      title: agency.title,
    });
    const { setId, questionCount } = await createPracticeSetFromQuestions({
      subjectId: subject.id,
      agencyId: agency.id,
      questionIds: prioritizedIds.slice(0, Math.min(20, prioritizedIds.length)),
      title: `${agency.title} · ซ้อมจุดอ่อน ${new Date().toLocaleDateString("th-TH")}`,
    });
    const session = await startExamAttempt({ setId, sessionId });
    return {
      mode: "existing_set",
      attemptId: session.attemptId,
      setId,
      questionCount,
      agencySlug: agency.slug,
      focusTopics: weakTopics,
    };
  }

  return {
    mode: "generate",
    agencySlug: agency.slug,
    retryTopics: weakTopics.length > 0 ? weakTopics : [],
    syllabusCategories:
      weakCategories.length > 0 ? weakCategories : undefined,
    questionCount: 100,
    reason:
      weakTopics.length > 0
        ? "สร้างชุดใหม่เน้นหัวข้อที่ทำได้น้อย (~100 ข้อ เฉลี่ยเนื้อหา)"
        : "ยังไม่มีข้อค้างพอ — สร้างชุดใหม่จากหมวดที่แม่นยำต่ำ (~100 ข้อ)",
  };
}