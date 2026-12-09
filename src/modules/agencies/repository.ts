import "server-only";

import { and, asc, eq, sql } from "drizzle-orm";

import { getDb } from "@/db";
import {
  agencies,
  agencyExamPositions,
  agencyRegulationSlots,
  questions,
  questionSets,
} from "@/db/schema";

import {
  AGENCY_CATALOG,
  AGENCY_REGULATION_SLOT_DEFINITIONS,
  FOREMAN_CIVIL_POSITION_SLUG,
  FOREMAN_CIVIL_POSITION_TITLE,
} from "./catalog";

export async function seedAgencyStructure() {
  const db = getDb();
  const seededAgencies = [];

  for (const entry of AGENCY_CATALOG) {
    const existing = await db
      .select()
      .from(agencies)
      .where(eq(agencies.slug, entry.slug))
      .limit(1);

    let agencyRow = existing[0];
    if (agencyRow) {
      const [updated] = await db
        .update(agencies)
        .set({
          title: entry.title,
          groupLabel: entry.groupLabel ?? null,
          sortOrder: entry.sortOrder,
          isActive: true,
        })
        .where(eq(agencies.id, agencyRow.id))
        .returning();
      agencyRow = updated;
    } else {
      const [created] = await db
        .insert(agencies)
        .values({
          slug: entry.slug,
          title: entry.title,
          groupLabel: entry.groupLabel ?? null,
          sortOrder: entry.sortOrder,
        })
        .returning();
      agencyRow = created;
    }

    const positionExisting = await db
      .select()
      .from(agencyExamPositions)
      .where(
        and(
          eq(agencyExamPositions.agencyId, agencyRow.id),
          eq(agencyExamPositions.positionSlug, FOREMAN_CIVIL_POSITION_SLUG),
        ),
      )
      .limit(1);

    if (!positionExisting[0]) {
      await db.insert(agencyExamPositions).values({
        agencyId: agencyRow.id,
        positionSlug: FOREMAN_CIVIL_POSITION_SLUG,
        positionTitle: FOREMAN_CIVIL_POSITION_TITLE,
        contentStatus: "vacant",
      });
    }

    for (const slot of AGENCY_REGULATION_SLOT_DEFINITIONS) {
      const byKey = await db
        .select()
        .from(agencyRegulationSlots)
        .where(
          and(
            eq(agencyRegulationSlots.agencyId, agencyRow.id),
            eq(agencyRegulationSlots.slotKey, slot.slotKey),
          ),
        )
        .limit(1);

      if (!byKey[0]) {
        await db.insert(agencyRegulationSlots).values({
          agencyId: agencyRow.id,
          slotKey: slot.slotKey,
          title: slot.title,
          description: slot.description,
          payload: null,
          status: "vacant",
        });
      } else if (!byKey[0].description) {
        await db
          .update(agencyRegulationSlots)
          .set({
            title: slot.title,
            description: slot.description,
          })
          .where(eq(agencyRegulationSlots.id, byKey[0].id));
      }
    }

    seededAgencies.push(agencyRow);
  }

  return seededAgencies;
}

export async function listAgenciesWithStats() {
  await seedAgencyStructure();
  const db = getDb();

  return db
    .select({
      id: agencies.id,
      slug: agencies.slug,
      title: agencies.title,
      groupLabel: agencies.groupLabel,
      sortOrder: agencies.sortOrder,
      positionStatus: agencyExamPositions.contentStatus,
      questionCount: sql<number>`count(distinct ${questions.id}) filter (where ${questions.agencyId} = ${agencies.id})::int`,
      setCount: sql<number>`count(distinct ${questionSets.id}) filter (where ${questionSets.agencyId} = ${agencies.id})::int`,
      vacantSlots: sql<number>`count(distinct ${agencyRegulationSlots.id}) filter (where ${agencyRegulationSlots.agencyId} = ${agencies.id} and ${agencyRegulationSlots.status} = 'vacant')::int`,
    })
    .from(agencies)
    .innerJoin(
      agencyExamPositions,
      eq(agencyExamPositions.agencyId, agencies.id),
    )
    .leftJoin(questions, eq(questions.agencyId, agencies.id))
    .leftJoin(questionSets, eq(questionSets.agencyId, agencies.id))
    .leftJoin(
      agencyRegulationSlots,
      eq(agencyRegulationSlots.agencyId, agencies.id),
    )
    .where(eq(agencies.isActive, true))
    .groupBy(
      agencies.id,
      agencies.slug,
      agencies.title,
      agencies.groupLabel,
      agencies.sortOrder,
      agencyExamPositions.contentStatus,
    )
    .orderBy(asc(agencies.sortOrder));
}

export async function getAgencyBySlug(slug: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(agencies)
    .where(eq(agencies.slug, slug))
    .limit(1);
  return rows[0] ?? null;
}