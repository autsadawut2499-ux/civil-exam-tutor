import { sql } from "drizzle-orm";
import { config } from "dotenv";
import { readFileSync } from "node:fs";

import { closeScriptDb, getScriptDb } from "../src/db/script-db";

config({ path: [".env.local", ".env"] });

async function main() {
  const file = JSON.parse(
    readFileSync("content/exam-guidelines/oag.json", "utf8"),
  );
  const fileTopics = (file.guidelinesPayload?.examTopics ?? []) as Array<{
    order: number;
    title: string;
  }>;
  console.log("FILE oag.json topics:", fileTopics.length);
  for (const t of fileTopics) {
    console.log(`  file ${t.order}: ${t.title}`);
  }

  const db = getScriptDb();
  const agencies = await db.execute(sql`
    select id, slug, title from agencies where slug = 'oag'
  `);
  const agency = (agencies.rows ?? agencies)[0] as
    | { id: string; slug: string; title: string }
    | undefined;
  console.log("\nDB agency:", agency ?? null);
  if (!agency) return;

  const revs = await db.execute(sql`
    select id, revision_no, status, title,
      jsonb_array_length(coalesce(guidelines_payload->'examTopics','[]'::jsonb)) as exam_topics_count
    from agency_exam_guideline_revisions
    where agency_id = ${agency.id}
    order by revision_no desc
  `);
  console.log("\nDB revisions:", revs.rows ?? revs);

  const topics = await db.execute(sql`
    select s.syllabus_item_id, s.kind, s.title, s.display_order, r.revision_no, r.status
    from exam_syllabus_items s
    join agency_exam_guideline_revisions r on r.id = s.revision_id
    where r.agency_id = ${agency.id} and r.status = 'published' and s.kind = 'topic'
    order by s.display_order
  `);
  const topicRows = (topics.rows ?? topics) as Array<{
    syllabus_item_id: number;
    title: string;
  }>;
  console.log("\nDB published topics:", topicRows.length);
  for (const t of topicRows) {
    console.log(`  db ${t.syllabus_item_id}: ${t.title}`);
  }

  const mismatches: string[] = [];
  if (fileTopics.length !== topicRows.length) {
    mismatches.push(
      `count file=${fileTopics.length} db=${topicRows.length}`,
    );
  }
  for (const ft of fileTopics) {
    const dbTitle = topicRows.find(
      (d) => Number(d.syllabus_item_id) === Number(ft.order),
    )?.title;
    if (!dbTitle) mismatches.push(`missing in db order=${ft.order}`);
    else if (dbTitle !== ft.title)
      mismatches.push(`title mismatch order=${ft.order}`);
  }

  const subjects = await db.execute(sql`
    select slug, title from subjects
    where slug like '%oag%' or title like '%อัยการ%'
  `);
  console.log("\nDB subjects:", subjects.rows ?? subjects);

  // exam-bank prosecutor files (original upload path)
  const bank = await db.execute(sql`
    select count(*)::int as n from questions q
    join agencies a on a.id = q.agency_id
    where a.slug = 'oag'
  `);
  console.log("\nDB oag questions count:", bank.rows?.[0] ?? bank);

  console.log("\nMATCH file↔db topics:", mismatches.length === 0 ? "YES" : "NO");
  if (mismatches.length) console.log(mismatches);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => closeScriptDb());
