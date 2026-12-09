import "server-only";

import { and, asc, eq, sql } from "drizzle-orm";

import { getDb } from "@/db";
import {
  agencies,
  agencyExamPositions,
  agencyRegulationSlots,
  questions,
  questionSets,
  tutorialVideos,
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

let agenciesSeedVerified = false;

async function ensureAgenciesSeeded() {
  if (agenciesSeedVerified) {
    return;
  }
  const db = getDb();
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(agencies)
    .where(eq(agencies.isActive, true));
  if ((row?.count ?? 0) < AGENCY_CATALOG.length) {
    await seedAgencyStructure();
  }
  agenciesSeedVerified = true;
}

/** รายชื่อหน่วยงาน + จำนวนคลิปที่เผยแพร่ สำหรับหน้าคลิปวิดีโอ (1 query เร็วมาก) */
export async function listAgenciesForMedia() {
  await ensureAgenciesSeeded();
  const db = getDb();

  return db
    .select({
      id: agencies.id,
      slug: agencies.slug,
      title: agencies.title,
      groupLabel: agencies.groupLabel,
      sortOrder: agencies.sortOrder,
      videoCount: sql<number>`(
        select count(*)::int
        from ${tutorialVideos}
        where ${tutorialVideos.agencyId} = ${agencies.id}
          and ${tutorialVideos.isPublished} = true
      )`,
    })
    .from(agencies)
    .where(eq(agencies.isActive, true))
    .orderBy(asc(agencies.sortOrder));
}

export async function listAgenciesWithStats() {
  await ensureAgenciesSeeded();
  const db = getDb();

  return db
    .select({
      id: agencies.id,
      slug: agencies.slug,
      title: agencies.title,
      groupLabel: agencies.groupLabel,
      sortOrder: agencies.sortOrder,
      positionStatus: agencyExamPositions.contentStatus,
      questionCount: sql<number>`(
        select count(*)::int
        from ${questions}
        where ${questions.agencyId} = ${agencies.id}
      )`,
      setCount: sql<number>`(
        select count(*)::int
        from ${questionSets}
        where ${questionSets.agencyId} = ${agencies.id}
      )`,
      vacantSlots: sql<number>`(
        select count(*)::int
        from ${agencyRegulationSlots}
        where ${agencyRegulationSlots.agencyId} = ${agencies.id}
          and ${agencyRegulationSlots.status} = 'vacant'
      )`,
      videoCount: sql<number>`(
        select count(*)::int
        from ${tutorialVideos}
        where ${tutorialVideos.agencyId} = ${agencies.id}
          and ${tutorialVideos.isPublished} = true
      )`,
    })
    .from(agencies)
    .innerJoin(
      agencyExamPositions,
      eq(agencyExamPositions.agencyId, agencies.id),
    )
    .where(eq(agencies.isActive, true))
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