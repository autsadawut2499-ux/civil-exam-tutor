import "server-only";

import { and, asc, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { agencies, questions, subjects, wrongQuestionItems } from "@/db/schema";
import type { ExamQuestionPublic } from "@/types/exam";

export async function listWrongQuestionsForSession(
  sessionId: string,
  options?: { subjectSlug?: string; agencySlug?: string },
) {
  const db = getDb();
  const subjectSlug = options?.subjectSlug;
  const agencySlug = options?.agencySlug;

  const filters = [
    eq(wrongQuestionItems.anonymousSessionId, sessionId),
    eq(wrongQuestionItems.status, "open"),
  ];
  if (subjectSlug) {
    filters.push(eq(subjects.slug, subjectSlug));
  }
  if (agencySlug) {
    filters.push(eq(agencies.slug, agencySlug));
  }
  const whereClause = and(...filters);

  const rows = await db
    .select({
      wrongId: wrongQuestionItems.id,
      questionId: questions.id,
      stem: questions.stem,
      choices: questions.choices,
      imageUrl: questions.imageUrl,
      svgCode: questions.svgCode,
      topic: questions.topic,
      subjectSlug: subjects.slug,
      subjectTitle: subjects.title,
      agencySlug: agencies.slug,
      agencyTitle: agencies.title,
    })
    .from(wrongQuestionItems)
    .innerJoin(questions, eq(wrongQuestionItems.questionId, questions.id))
    .innerJoin(subjects, eq(wrongQuestionItems.subjectId, subjects.id))
    .leftJoin(agencies, eq(wrongQuestionItems.agencyId, agencies.id))
    .where(whereClause)
    .orderBy(asc(wrongQuestionItems.createdAt));

  const bySubject = new Map<
    string,
    {
      subject: { slug: string; title: string };
      questions: ExamQuestionPublic[];
    }
  >();

  let ordinal = 0;
  for (const row of rows) {
    ordinal += 1;
    const bucket = bySubject.get(row.subjectSlug) ?? {
      subject: { slug: row.subjectSlug, title: row.subjectTitle },
      questions: [],
    };
    bucket.questions.push({
      id: row.questionId,
      ordinal,
      stem: row.stem,
      choices: row.choices,
      media: {
        imageUrl: row.imageUrl ?? undefined,
        svgCode: row.svgCode ?? undefined,
      },
      topic: row.topic,
    });
    bySubject.set(row.subjectSlug, bucket);
  }

  return Array.from(bySubject.values());
}

export async function markWrongMastered(wrongId: string, sessionId: string) {
  const db = getDb();
  await db
    .update(wrongQuestionItems)
    .set({ status: "mastered" })
    .where(
      and(
        eq(wrongQuestionItems.id, wrongId),
        eq(wrongQuestionItems.anonymousSessionId, sessionId),
      ),
    );
  return { ok: true };
}