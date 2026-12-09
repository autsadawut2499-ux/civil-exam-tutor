/**
 * ซิงก์ exam_syllabus_items จากแนวทาง published ทุกกรมใน DB (รันซ้ำได้)
 * Usage: npm run db:seed-syllabus
 */
import { asc, eq } from "drizzle-orm";
import { config } from "dotenv";

import {
  agencies,
  agencyExamGuidelineRevisions,
} from "../src/db/schema";
import { closeScriptDb, getScriptDb } from "../src/db/script-db";
import { syncExamSyllabusForRevision } from "../src/modules/exam-syllabus/store";

config({ path: [".env.local", ".env"] });

async function main() {
  const db = getScriptDb();
  const allAgencies = await db
    .select()
    .from(agencies)
    .where(eq(agencies.isActive, true))
    .orderBy(asc(agencies.sortOrder));

  let synced = 0;
  let skipped = 0;

  for (const agency of allAgencies) {
    const revisions = await db
      .select()
      .from(agencyExamGuidelineRevisions)
      .where(eq(agencyExamGuidelineRevisions.agencyId, agency.id));

    const pub = revisions.find((r) => r.status === "published");
    if (!pub) {
      skipped += 1;
      console.log(`skip ${agency.slug} — no published guideline`);
      continue;
    }

    const result = await syncExamSyllabusForRevision(db, {
      agencyId: agency.id,
      revisionId: pub.id,
      guidelinesPayload: pub.guidelinesPayload,
    });
    synced += 1;
    console.log(
      `sync ${agency.slug} rev ${pub.revisionNo}: +${result.inserted} ~${result.updated}`,
    );
  }

  console.log(`Done. synced=${synced} skipped=${skipped}`);
  await closeScriptDb();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});