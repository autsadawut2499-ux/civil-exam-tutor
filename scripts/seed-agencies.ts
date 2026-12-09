import { and, eq } from "drizzle-orm";

import { closeScriptDb, getScriptDb } from "../src/db/script-db";
import {
  agencies,
  agencyExamPositions,
  agencyRegulationSlots,
} from "../src/db/schema";
import {
  AGENCY_CATALOG,
  AGENCY_REGULATION_SLOT_DEFINITIONS,
  FOREMAN_CIVIL_POSITION_SLUG,
  FOREMAN_CIVIL_POSITION_TITLE,
} from "../src/modules/agencies/catalog";

async function main() {
  const db = getScriptDb();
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
      }
    }

    seededAgencies.push(agencyRow);
  }

  console.log(`Prepared ${seededAgencies.length} departmental agencies.`);
  console.log(
    "Each agency: foreman-civil position (vacant) + 3 regulation slots (vacant).",
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => closeScriptDb());