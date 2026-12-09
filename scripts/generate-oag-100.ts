/**
 * สร้างข้อสอบจริง 100 ข้อ สำหรับสำนักงานอัยการสูงสุด (oag)
 * ผ่าน POST /api/generate/stream แล้วตรวจผลใน DB
 *
 * Usage: npx tsx scripts/generate-oag-100.ts [baseUrl]
 */
import { sql } from "drizzle-orm";
import { config } from "dotenv";
import { writeFileSync } from "node:fs";

import { closeScriptDb, getScriptDb } from "../src/db/script-db";

config({ path: [".env.local", ".env"] });

const BASE = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const AGENCY = "oag";
const TARGET = 100;

type ProgressEvent = {
  type?: string;
  generatedCount?: number;
  targetCount?: number;
  round?: number;
  totalRounds?: number;
  message?: string;
  phase?: string;
  setId?: string;
  questionCount?: number;
  error?: string;
  agency?: { title?: string; slug?: string };
};

async function main() {
  console.log(`BASE=${BASE}`);
  console.log(`Generating ${TARGET} questions for ${AGENCY}…`);
  console.log("(SSE stream — this may take several minutes)\n");

  const res = await fetch(`${BASE}/api/generate/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      agencySlug: AGENCY,
      questionCount: TARGET,
      difficulty: "mixed",
      setTitle: `สำนักงานอัยการสูงสุด · ชุดสอบ ${TARGET} ข้อ (ทดสอบเฉลี่ยหัวข้อจริง)`,
    }),
  });

  if (!res.ok || !res.body) {
    const err = await res.text();
    throw new Error(`stream HTTP ${res.status}: ${err}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let donePayload: ProgressEvent | null = null;
  const progressLog: ProgressEvent[] = [];
  let lastPct = -1;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";
    for (const chunk of chunks) {
      const line = chunk.split("\n").find((l) => l.startsWith("data: "));
      if (!line) continue;
      const payload = JSON.parse(line.slice(6)) as ProgressEvent;
      if (payload.type === "error") {
        throw new Error(payload.error ?? "generation error");
      }
      if (payload.type === "progress") {
        progressLog.push(payload);
        const pct = Math.round(
          ((payload.generatedCount ?? 0) / (payload.targetCount ?? TARGET)) *
            100,
        );
        if (pct !== lastPct && (pct % 5 === 0 || pct >= 99)) {
          lastPct = pct;
          console.log(
            `[progress ${pct}%] r${payload.round ?? "?"}/${payload.totalRounds ?? "?"} ${payload.message ?? ""}`,
          );
        }
      }
      if (payload.type === "done") {
        donePayload = payload;
        console.log(
          `[done] setId=${payload.setId} questionCount=${payload.questionCount}`,
        );
      }
    }
  }

  if (!donePayload?.setId) {
    throw new Error("stream ended without done/setId");
  }

  const db = getScriptDb();
  const setId = donePayload.setId;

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

  const result = {
    done: donePayload,
    summary: (summary.rows ?? summary)[0],
    distribution: byTopic.rows ?? byTopic,
    progressEvents: progressLog.length,
    lastProgress: progressLog[progressLog.length - 1] ?? null,
  };

  writeFileSync(
    "scripts/_oag-100-generation-result.json",
    JSON.stringify(result, null, 2),
  );

  console.log("\n=== SUMMARY ===");
  console.log(result.summary);
  console.log("\n=== DISTRIBUTION ===");
  console.log(result.distribution);
  const items = Number((result.summary as { set_items?: number })?.set_items ?? 0);
  const sumDist = (result.distribution as Array<{ n: number }>).reduce(
    (s, r) => s + Number(r.n),
    0,
  );
  console.log(`\nset_items=${items} dist_sum=${sumDist} target=${TARGET}`);
  console.log(
    items === TARGET && sumDist === TARGET
      ? "PASS: ครบ 100 ข้อ"
      : `FAIL: ได้ ${items} ข้อ (คาด ${TARGET})`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => closeScriptDb());
