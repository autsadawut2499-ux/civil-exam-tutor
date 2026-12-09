/**
 * ลบข้อสอบ/ชุดข้อสอบที่ติดแท็ก demo ออกจาก Neon ทั้งหมด
 * Usage: npx tsx scripts/purge-demo-exams.ts
 */
import { sql } from "drizzle-orm";
import { config } from "dotenv";

import { closeScriptDb, getScriptDb } from "../src/db/script-db";

config({ path: [".env.local", ".env"] });

async function main() {
  const db = getScriptDb();

  const before = await db.execute(sql`
    select
      (select count(*)::int from questions where tags @> '["demo"]'::jsonb) as demo_questions,
      (select count(*)::int from question_sets
        where title like 'จำลองข้อสอบนายช่างโยธา%') as demo_sets,
      (select count(*)::int from source_documents
        where payload->>'mode' = 'agency_foreman_demo') as demo_sources
  `);

  console.log("before", before.rows?.[0] ?? before);

  await db.execute(sql`
    delete from attempt_answers
    where question_id in (
      select id from questions where tags @> '["demo"]'::jsonb
    )
  `);

  await db.execute(sql`
    delete from wrong_question_items
    where question_id in (
      select id from questions where tags @> '["demo"]'::jsonb
    )
  `);

  await db.execute(sql`
    delete from user_question_attempts
    where question_id in (
      select id from questions where tags @> '["demo"]'::jsonb
    )
  `);

  await db.execute(sql`
    delete from user_question_mastery
    where question_id in (
      select id from questions where tags @> '["demo"]'::jsonb
    )
  `);

  await db.execute(sql`
    delete from question_set_items
    where question_id in (
      select id from questions where tags @> '["demo"]'::jsonb
    )
  `);

  await db.execute(sql`
    delete from questions where tags @> '["demo"]'::jsonb
  `);

  await db.execute(sql`
    delete from question_sets
    where title like 'จำลองข้อสอบนายช่างโยธา%'
       or title like '%(เดโม)%'
  `);

  await db.execute(sql`
    delete from source_documents
    where payload->>'mode' = 'agency_foreman_demo'
  `);

  await db.execute(sql`
    delete from exam_attempts ea
    where not exists (
      select 1 from attempt_answers aa where aa.attempt_id = ea.id
    )
  `);

  const after = await db.execute(sql`
    select
      (select count(*)::int from questions where tags @> '["demo"]'::jsonb) as demo_questions,
      (select count(*)::int from question_sets
        where title like 'จำลองข้อสอบนายช่างโยธา%') as demo_sets,
      (select count(*)::int from source_documents
        where payload->>'mode' = 'agency_foreman_demo') as demo_sources,
      (select count(*)::int from questions) as total_questions,
      (select count(*)::int from question_sets) as total_sets
  `);

  console.log("after", after.rows?.[0] ?? after);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => closeScriptDb());
