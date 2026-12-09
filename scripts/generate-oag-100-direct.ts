/**
 * สร้างข้อสอบจริง 100 ข้อ oag โดยเรียก service โดยตรง (ไม่ผ่าน Next HTTP)
 * Usage: npx tsx scripts/generate-oag-100-direct.ts
 */
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { config } from "dotenv";

config({ path: [".env.local", ".env"] });

const require = createRequire(import.meta.url);
const Module = require("module") as typeof import("module") & {
  _load: (request: string, parent: unknown, isMain: boolean) => unknown;
};
const originalLoad = Module._load;
Module._load = function (request: string, parent: unknown, isMain: boolean) {
  if (request === "server-only") {
    return {};
  }
  return originalLoad(request, parent, isMain);
};

const TARGET = 100;
const AGENCY = "oag";

async function main() {
  const { sql } = await import("drizzle-orm");
  const { closeScriptDb, getScriptDb } = await import("../src/db/script-db");
  const { generateAndStoreAgencyExamSet } = await import(
    "../src/modules/generation/service"
  );

  console.log(`Direct generate ${TARGET} for ${AGENCY}…\n`);
  let lastPct = -1;

  try {
    const result = await generateAndStoreAgencyExamSet(
      {
        agencySlug: AGENCY,
        questionCount: TARGET,
        difficulty: "mixed",
        setTitle: `สำนักงานอัยการสูงสุด · ชุดสอบ ${TARGET} ข้อ (ทดสอบเฉลี่ยหัวข้อจริง)`,
      },
      {
        onProgress: (event) => {
          const pct = Math.round(
            (event.generatedCount / Math.max(1, event.targetCount)) * 100,
          );
          if (
            pct !== lastPct &&
            (pct % 5 === 0 || pct >= 95 || event.phase === "done")
          ) {
            lastPct = pct;
            console.log(
              `[${pct}%] r${event.round}/${event.totalRounds} ${event.message}`,
            );
          }
        },
      },
    );

    console.log("\n[done]", result);

    const db = getScriptDb();
    const setId = result.setId;

    const summary = await db.execute(sql`
      select
        qs.id as set_id,
        qs.title,
        qs.target_count,
        a.slug,
        a.title as agency_title,
        (select count(*)::int from question_set_items qi where qi.set_id = qs.id) as set_items,
        (select count(*)::int from questions q
          join question_set_items qi on qi.question_id = q.id
          where qi.set_id = qs.id and q.tags @> '["central_bank"]'::jsonb) as central_bank_tagged,
        (select count(distinct q.stem)::int from questions q
          join question_set_items qi on qi.question_id = q.id
          where qi.set_id = qs.id) as distinct_stems
      from question_sets qs
      join agencies a on a.id = qs.agency_id
      where qs.id = ${setId}
    `);

    const byTopic = await db.execute(sql`
      select
        coalesce(
          (
            select (regexp_match(tag, 'syllabus_item_id:([0-9]+)'))[1]
            from jsonb_array_elements_text(q.tags) as tag
            where tag like 'syllabus_item_id:%'
            limit 1
          ),
          substring(q.topic from 'syllabus:([0-9]+)')
        ) as syllabus_item_id,
        count(*)::int as n
      from questions q
      join question_set_items qi on qi.question_id = q.id
      where qi.set_id = ${setId}
      group by 1
      order by 1::int nulls last
    `);

    const out = {
      result,
      summary: (summary.rows ?? summary)[0],
      distribution: byTopic.rows ?? byTopic,
    };
    writeFileSync(
      "scripts/_oag-100-generation-result.json",
      JSON.stringify(out, null, 2),
    );

    const items = Number((out.summary as { set_items?: number })?.set_items ?? 0);
    const central = Number(
      (out.summary as { central_bank_tagged?: number })?.central_bank_tagged ?? 0,
    );
    const distinct = Number(
      (out.summary as { distinct_stems?: number })?.distinct_stems ?? 0,
    );
    const dist = out.distribution as Array<{
      syllabus_item_id: string;
      n: number;
    }>;
    const sumDist = dist.reduce((s, r) => s + Number(r.n), 0);

    console.log("\n=== SUMMARY ===");
    console.log(out.summary);
    console.log("\n=== DISTRIBUTION ===");
    for (const row of dist) {
      console.log(`  topic ${row.syllabus_item_id}: ${row.n}`);
    }
    console.log(
      `\nset_items=${items} central_bank=${central} distinct_stems=${distinct} dist_sum=${sumDist}`,
    );
    if (items === TARGET && central === TARGET && distinct === TARGET) {
      console.log("PASS: ครบ 100 ข้อ / central_bank / ไม่ซ้ำ stem ในชุด");
    } else {
      console.log(
        `CHECK: items=${items} central=${central} distinct=${distinct} (target ${TARGET})`,
      );
    }
  } finally {
    await closeScriptDb();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
