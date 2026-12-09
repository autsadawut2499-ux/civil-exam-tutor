/**
 * ตรวจสอบความพร้อมหน่วยงานหน้าแรก + สถานะข้อสอบ demo
 * Usage: npm run db:audit-agencies
 */
import { sql } from "drizzle-orm";
import { config } from "dotenv";

import { HOME_AGENCY_OPTIONS } from "../src/components/home/agency-home-options";
import { closeScriptDb, getScriptDb } from "../src/db/script-db";

config({ path: [".env.local", ".env"] });

const FOCUS = ["oag", "doh", "caat", "corrections"] as const;

async function main() {
  const db = getScriptDb();

  const demo = await db.execute(sql`
    select
      (select count(*)::int from questions where tags @> '["demo"]'::jsonb) as demo_questions,
      (select count(*)::int from question_sets
        where title like 'จำลองข้อสอบนายช่างโยธา%') as demo_sets,
      (select count(*)::int from source_documents
        where payload->>'mode' = 'agency_foreman_demo') as demo_sources,
      (select count(*)::int from questions where tags @> '["central_bank"]'::jsonb) as central_bank
  `);

  const readiness = await db.execute(sql`
    select
      a.slug,
      a.title,
      exists (
        select 1 from agency_exam_guideline_revisions r
        where r.agency_id = a.id and r.status = 'published'
      ) as has_published,
      (
        select count(*)::int from exam_syllabus_items s
        join agency_exam_guideline_revisions r on r.id = s.revision_id
        where r.agency_id = a.id and r.status = 'published' and s.kind = 'topic'
      ) as topic_count
    from agencies a
    where a.slug in (
      'oag','fine-arts','doa','doasc','doae','dpd','doh','drr','rid','lands',
      'dnr','dgr','dmr','dede','marine','caat','dola','bma','corrections','djop',
      'mod-ps','moph-ps','dnpp','royal-forest'
    )
    order by a.sort_order, a.slug
  `);

  const rows = (readiness.rows ?? readiness) as Array<{
    slug: string;
    title: string;
    has_published: boolean;
    topic_count: number;
  }>;

  const ready = rows.filter((r) => r.has_published && r.topic_count > 0);
  const missing = rows.filter((r) => !r.has_published || r.topic_count <= 0);

  const dola = await db.execute(sql`
    select slug, title from agencies where slug = 'dola'
  `);

  console.log("=== DEMO ===");
  console.log(demo.rows?.[0] ?? demo);
  console.log("\n=== HOME AGENCIES ===");
  console.log(`ready ${ready.length}/${rows.length}`);
  if (missing.length) {
    console.log(
      "not ready:",
      missing.map((m) => `${m.slug}(topics=${m.topic_count})`).join(", "),
    );
  }
  console.log("\n=== FOCUS (oag/doh/caat/corrections) ===");
  for (const slug of FOCUS) {
    const row = rows.find((r) => r.slug === slug);
    console.log(
      row
        ? `${slug}: published=${row.has_published} topics=${row.topic_count} title=${row.title}`
        : `${slug}: MISSING agency row`,
    );
  }
  console.log("\n=== DOLA TITLE ===");
  console.log(dola.rows?.[0] ?? dola);
  console.log(
    "home title:",
    HOME_AGENCY_OPTIONS.find((o) => o.slug === "dola")?.title,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => closeScriptDb());
