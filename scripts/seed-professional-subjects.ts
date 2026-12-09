import { eq } from "drizzle-orm";

import { closeScriptDb, getScriptDb } from "../src/db/script-db";
import { curriculumTracks, subjects } from "../src/db/schema";
import {
  PROFESSIONAL_CIVIL_SUBJECTS,
  PROFESSIONAL_CIVIL_TRACK,
  PROFESSIONAL_CIVIL_TRACK_SLUG,
} from "../src/modules/subjects/catalog";

async function main() {
  const db = getScriptDb();

  const existingTrack = await db
    .select()
    .from(curriculumTracks)
    .where(eq(curriculumTracks.slug, PROFESSIONAL_CIVIL_TRACK_SLUG))
    .limit(1);

  let track = existingTrack[0];
  if (!track) {
    const [created] = await db
      .insert(curriculumTracks)
      .values({
        slug: PROFESSIONAL_CIVIL_TRACK.slug,
        title: PROFESSIONAL_CIVIL_TRACK.title,
        description: PROFESSIONAL_CIVIL_TRACK.description,
        isActive: true,
      })
      .returning();
    track = created;
  }

  const seeded = [];
  for (const item of PROFESSIONAL_CIVIL_SUBJECTS) {
    const existing = await db
      .select()
      .from(subjects)
      .where(eq(subjects.slug, item.slug))
      .limit(1);

    if (existing[0]) {
      const [updated] = await db
        .update(subjects)
        .set({
          trackId: track.id,
          title: item.title,
          description: item.description,
          sortOrder: item.sortOrder,
        })
        .where(eq(subjects.id, existing[0].id))
        .returning();
      seeded.push(updated);
    } else {
      const [created] = await db
        .insert(subjects)
        .values({
          trackId: track.id,
          slug: item.slug,
          title: item.title,
          description: item.description,
          sortOrder: item.sortOrder,
        })
        .returning();
      seeded.push(created);
    }
  }

  console.log(`Track: ${track.title} (${track.slug})`);
  console.log(`Seeded ${seeded.length} professional subjects.`);
  for (const s of seeded) {
    console.log(`  ${s.sortOrder}. ${s.title} [${s.slug}]`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => closeScriptDb());