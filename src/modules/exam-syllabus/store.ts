import { and, asc, desc, eq } from "drizzle-orm";

import {
  agencyExamGuidelineRevisions,
  examSyllabusItems,
} from "@/db/schema";

import type { GuidelinesDb } from "@/modules/exam-guidelines/store";

import {
  flattenGuidelinePayloadToSyllabusRows,
  type FlatSyllabusRow,
} from "./flatten";

export async function syncExamSyllabusForRevision(
  db: GuidelinesDb,
  input: {
    agencyId: string;
    revisionId: string;
    guidelinesPayload: Record<string, unknown> | null;
  },
): Promise<{ inserted: number; updated: number }> {
  const rows = flattenGuidelinePayloadToSyllabusRows(input.guidelinesPayload);
  let inserted = 0;
  let updated = 0;

  const existing = await db
    .select({ itemKey: examSyllabusItems.itemKey })
    .from(examSyllabusItems)
    .where(eq(examSyllabusItems.revisionId, input.revisionId));
  const keysBefore = new Set(existing.map((r) => r.itemKey));

  for (const row of rows) {
    const values = toInsertValues(input.agencyId, input.revisionId, row);
    if (keysBefore.has(row.itemKey)) {
      await db
        .update(examSyllabusItems)
        .set({
          ...values,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(examSyllabusItems.revisionId, input.revisionId),
            eq(examSyllabusItems.itemKey, row.itemKey),
          ),
        );
      updated += 1;
    } else {
      await db.insert(examSyllabusItems).values(values);
      inserted += 1;
      keysBefore.add(row.itemKey);
    }
  }

  const payloadKeys = new Set(rows.map((r) => r.itemKey));
  for (const key of keysBefore) {
    if (!payloadKeys.has(key)) {
      await db
        .delete(examSyllabusItems)
        .where(
          and(
            eq(examSyllabusItems.revisionId, input.revisionId),
            eq(examSyllabusItems.itemKey, key),
          ),
        );
    }
  }

  return { inserted, updated };
}

function toInsertValues(
  agencyId: string,
  revisionId: string,
  row: FlatSyllabusRow,
) {
  return {
    agencyId,
    revisionId,
    itemKey: row.itemKey,
    parentItemKey: row.parentItemKey,
    kind: row.kind,
    category: row.category,
    syllabusItemId: row.syllabusItemId,
    displayOrder: row.displayOrder,
    title: row.title,
    detailMarkdown: row.detailMarkdown,
    legalReference: row.legalReference,
    subtopics: row.subtopics,
    weight: row.weight,
  };
}

export async function listPublishedSyllabusForAgency(
  db: GuidelinesDb,
  agencyId: string,
) {
  const [revision] = await db
    .select()
    .from(agencyExamGuidelineRevisions)
    .where(
      and(
        eq(agencyExamGuidelineRevisions.agencyId, agencyId),
        eq(agencyExamGuidelineRevisions.status, "published"),
      ),
    )
    .orderBy(desc(agencyExamGuidelineRevisions.revisionNo))
    .limit(1);

  if (!revision) {
    return { revision: null, items: [] as typeof examSyllabusItems.$inferSelect[] };
  }

  const items = await db
    .select()
    .from(examSyllabusItems)
    .where(eq(examSyllabusItems.revisionId, revision.id))
    .orderBy(asc(examSyllabusItems.displayOrder));

  return { revision, items };
}

export async function getSyllabusItemByAgencyAndOrdinal(
  db: GuidelinesDb,
  agencyId: string,
  syllabusItemId: number,
) {
  const { revision, items } = await listPublishedSyllabusForAgency(db, agencyId);
  if (!revision) {
    return null;
  }
  return (
    items.find(
      (i) => i.kind === "topic" && i.syllabusItemId === syllabusItemId,
    ) ?? null
  );
}