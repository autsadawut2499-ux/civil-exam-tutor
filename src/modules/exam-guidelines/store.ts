import { and, asc, desc, eq } from "drizzle-orm";

import type { NeonHttpDatabase } from "drizzle-orm/neon-http";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import {
  agencies,
  agencyExamGuidelineRevisions,
  agencyExamGuidelineSections,
} from "@/db/schema";
import type * as schema from "@/db/schema";

import {
  getCustomAgencyBySlug,
  syncCustomAgencyToCoreAgenciesTable,
} from "@/modules/custom-agencies/service";
import { syncExamSyllabusForRevision } from "@/modules/exam-syllabus/store";

import { upsertAgencyGuidelineSchema } from "./schemas";

/** รองรับทั้ง Neon HTTP (API) และ pg pool (CLI) */
export type GuidelinesDb =
  | NodePgDatabase<typeof schema>
  | NeonHttpDatabase<typeof schema>;

export async function getAgencyBySlugOrThrow(db: GuidelinesDb, slug: string) {
  const [row] = await db
    .select()
    .from(agencies)
    .where(eq(agencies.slug, slug))
    .limit(1);
  if (row) {
    return row;
  }
  const custom = await getCustomAgencyBySlug(slug).catch(() => null);
  if (custom) {
    const synced = await syncCustomAgencyToCoreAgenciesTable(custom);
    if (synced) {
      return synced;
    }
  }
  throw new Error(`ไม่พบกรม slug: ${slug}`);
}

async function packRevision(
  db: GuidelinesDb,
  revisionId: string,
  revision: typeof agencyExamGuidelineRevisions.$inferSelect,
) {
  const sections = await db
    .select()
    .from(agencyExamGuidelineSections)
    .where(eq(agencyExamGuidelineSections.revisionId, revisionId))
    .orderBy(asc(agencyExamGuidelineSections.sortOrder));

  return {
    id: revision.id,
    revisionNo: revision.revisionNo,
    status: revision.status,
    title: revision.title,
    guidelinesMarkdown: revision.guidelinesMarkdown,
    guidelinesPayload: revision.guidelinesPayload,
    aiSystemPrompt: revision.aiSystemPrompt,
    sourceNotes: revision.sourceNotes,
    publishedAt: revision.publishedAt?.toISOString() ?? null,
    updatedAt: revision.updatedAt.toISOString(),
    sections: sections.map((s) => ({
      sectionKey: s.sectionKey,
      sortOrder: s.sortOrder,
      title: s.title,
      bodyMarkdown: s.bodyMarkdown,
      bodyPayload: s.bodyPayload,
    })),
  };
}

export async function getAgencyExamGuidelineStatus(
  db: GuidelinesDb,
  agencySlug: string,
) {
  const agency = await getAgencyBySlugOrThrow(db, agencySlug);

  const revisions = await db
    .select()
    .from(agencyExamGuidelineRevisions)
    .where(eq(agencyExamGuidelineRevisions.agencyId, agency.id))
    .orderBy(desc(agencyExamGuidelineRevisions.revisionNo));

  const published = revisions.find((r) => r.status === "published") ?? null;
  const draft = revisions.find((r) => r.status === "draft") ?? null;

  return {
    agency: {
      id: agency.id,
      slug: agency.slug,
      title: agency.title,
    },
    ready: true,
    hasAnyGuideline: revisions.length > 0,
    revisionCount: revisions.length,
    published: published
      ? await packRevision(db, published.id, published)
      : null,
    draft: draft ? await packRevision(db, draft.id, draft) : null,
  };
}

export async function upsertAgencyExamGuideline(
  db: GuidelinesDb,
  agencySlug: string,
  input: unknown,
) {
  const body = upsertAgencyGuidelineSchema.parse(input);
  const agency = await getAgencyBySlugOrThrow(db, agencySlug);

  const draftRows = await db
    .select()
    .from(agencyExamGuidelineRevisions)
    .where(
      and(
        eq(agencyExamGuidelineRevisions.agencyId, agency.id),
        eq(agencyExamGuidelineRevisions.status, "draft"),
      ),
    )
    .limit(1);

  let revision = draftRows[0];
  if (!revision) {
    const latest = await db
      .select()
      .from(agencyExamGuidelineRevisions)
      .where(eq(agencyExamGuidelineRevisions.agencyId, agency.id))
      .orderBy(desc(agencyExamGuidelineRevisions.revisionNo))
      .limit(1);

    const nextRev = (latest[0]?.revisionNo ?? 0) + 1;
    const [created] = await db
      .insert(agencyExamGuidelineRevisions)
      .values({
        agencyId: agency.id,
        revisionNo: nextRev,
        status: "draft",
        title: body.title,
        guidelinesMarkdown: body.guidelinesMarkdown ?? null,
        guidelinesPayload: body.guidelinesPayload ?? null,
        aiSystemPrompt: body.aiSystemPrompt ?? null,
        sourceNotes: body.sourceNotes ?? null,
      })
      .returning();
    revision = created;
  } else {
    const [updated] = await db
      .update(agencyExamGuidelineRevisions)
      .set({
        title: body.title,
        guidelinesMarkdown: body.guidelinesMarkdown ?? null,
        guidelinesPayload: body.guidelinesPayload ?? null,
        aiSystemPrompt: body.aiSystemPrompt ?? null,
        sourceNotes: body.sourceNotes ?? null,
        updatedAt: new Date(),
      })
      .where(eq(agencyExamGuidelineRevisions.id, revision.id))
      .returning();
    revision = updated;
  }

  if (body.sections?.length) {
    for (const [index, section] of body.sections.entries()) {
      const sortOrder = section.sortOrder ?? index + 1;
      const existing = await db
        .select()
        .from(agencyExamGuidelineSections)
        .where(
          and(
            eq(agencyExamGuidelineSections.revisionId, revision.id),
            eq(agencyExamGuidelineSections.sectionKey, section.sectionKey),
          ),
        )
        .limit(1);

      if (existing[0]) {
        await db
          .update(agencyExamGuidelineSections)
          .set({
            sortOrder,
            title: section.title,
            bodyMarkdown: section.bodyMarkdown,
            bodyPayload: section.bodyPayload ?? null,
            updatedAt: new Date(),
          })
          .where(eq(agencyExamGuidelineSections.id, existing[0].id));
      } else {
        await db.insert(agencyExamGuidelineSections).values({
          revisionId: revision.id,
          sectionKey: section.sectionKey,
          sortOrder,
          title: section.title,
          bodyMarkdown: section.bodyMarkdown,
          bodyPayload: section.bodyPayload ?? null,
        });
      }
    }
  }

  if (body.publish) {
    await db
      .update(agencyExamGuidelineRevisions)
      .set({ status: "archived", updatedAt: new Date() })
      .where(
        and(
          eq(agencyExamGuidelineRevisions.agencyId, agency.id),
          eq(agencyExamGuidelineRevisions.status, "published"),
        ),
      );

    await db
      .update(agencyExamGuidelineRevisions)
      .set({
        status: "published",
        publishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(agencyExamGuidelineRevisions.id, revision.id));

    await syncExamSyllabusForRevision(db, {
      agencyId: agency.id,
      revisionId: revision.id,
      guidelinesPayload: revision.guidelinesPayload,
    });
  }

  return getAgencyExamGuidelineStatus(db, agencySlug);
}

export async function listAgenciesGuidelineReadiness(db: GuidelinesDb) {
  const allAgencies = await db
    .select()
    .from(agencies)
    .where(eq(agencies.isActive, true))
    .orderBy(asc(agencies.sortOrder));

  const result = [];
  for (const agency of allAgencies) {
    const status = await getAgencyExamGuidelineStatus(db, agency.slug);
    result.push({
      slug: agency.slug,
      title: agency.title,
      hasGuideline: status.hasAnyGuideline,
      hasPublished: Boolean(status.published),
      hasDraft: Boolean(status.draft),
      revisionCount: status.revisionCount,
    });
  }
  return result;
}