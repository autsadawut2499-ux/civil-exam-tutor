import "server-only";

import { getDb } from "@/db";
import { getAgencyBySlugOrThrow } from "@/modules/exam-guidelines/store";

import type { AgencySyllabusItem } from "@/modules/exam-guidelines/syllabus";

import { listPublishedSyllabusForAgency } from "./store";

export type SyllabusListOptions = {
  categories?: string[];
  syllabusItemIds?: number[];
};

export function dbRowsToAiSyllabusItems(
  rows: Awaited<
    ReturnType<typeof listPublishedSyllabusForAgency>
  >["items"],
  filter?: SyllabusListOptions,
): AgencySyllabusItem[] {
  let filtered = rows;
  if (filter?.categories?.length) {
    const set = new Set(filter.categories);
    filtered = filtered.filter((r) => set.has(r.category));
  }
  if (filter?.syllabusItemIds?.length) {
    const set = new Set(filter.syllabusItemIds);
    filtered = filtered.filter((r) => set.has(r.syllabusItemId));
  }

  return filtered.map((row) => ({
    syllabus_item_id: row.syllabusItemId,
    category: row.category as AgencySyllabusItem["category"],
    category_label: row.category,
    group: row.kind,
    title: row.title,
    notes: row.detailMarkdown ?? undefined,
    subtopics: row.subtopics ?? undefined,
    examples: row.legalReference ? [row.legalReference] : undefined,
    weight: row.weight,
    item_key: row.itemKey,
    kind: row.kind,
  }));
}

export async function getAgencySyllabusFromDb(
  agencySlug: string,
  filter?: SyllabusListOptions,
) {
  const db = getDb();
  const agency = await getAgencyBySlugOrThrow(db, agencySlug);
  const { revision, items } = await listPublishedSyllabusForAgency(
    db,
    agency.id,
  );
  if (!revision) {
    return {
      agency: { id: agency.id, slug: agency.slug, title: agency.title },
      revision: null,
      items: [] as ReturnType<typeof dbRowsToAiSyllabusItems>,
      rawCount: 0,
    };
  }

  const mapped = dbRowsToAiSyllabusItems(items, filter);
  return {
    agency: { id: agency.id, slug: agency.slug, title: agency.title },
    revision: {
      id: revision.id,
      revisionNo: revision.revisionNo,
      title: revision.title,
    },
    items: mapped,
    rawCount: items.length,
  };
}