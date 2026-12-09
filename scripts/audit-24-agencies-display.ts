/**
 * ตรวจ 24 หน่วยงานหน้าแรก: JSON / DB / syllabus API / ความพร้อมแสดงบนการ์ด
 * Usage: npx tsx scripts/audit-24-agencies-display.ts [baseUrl]
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { config } from "dotenv";

import { HOME_AGENCY_OPTIONS } from "../src/components/home/agency-home-options";
import { closeScriptDb, getScriptDb } from "../src/db/script-db";

config({ path: [".env.local", ".env"] });

const BASE = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");

type SyllabusItem = {
  syllabus_item_id: number;
  title: string;
  kind?: string;
};

function uniqueTopics(items: SyllabusItem[]) {
  const byId = new Map<number, SyllabusItem>();
  for (const item of items) {
    const isTopic = !item.kind || item.kind === "topic";
    if (!isTopic) continue;
    if (!byId.has(item.syllabus_item_id)) byId.set(item.syllabus_item_id, item);
  }
  if (byId.size > 0) return [...byId.values()];
  for (const item of items) {
    if (!byId.has(item.syllabus_item_id)) byId.set(item.syllabus_item_id, item);
  }
  return [...byId.values()];
}

async function main() {
  const db = getScriptDb();
  const results: Array<Record<string, unknown>> = [];

  console.log(`HOME agencies: ${HOME_AGENCY_OPTIONS.length}`);
  console.log(`BASE: ${BASE}\n`);

  for (const opt of HOME_AGENCY_OPTIONS) {
    const issues: string[] = [];
    const jsonPath = path.join(
      process.cwd(),
      "content",
      "exam-guidelines",
      `${opt.slug}.json`,
    );
    const hasJson = existsSync(jsonPath);
    let jsonTopicCount = 0;
    if (hasJson) {
      try {
        const raw = JSON.parse(readFileSync(jsonPath, "utf8"));
        jsonTopicCount = Array.isArray(raw?.guidelinesPayload?.examTopics)
          ? raw.guidelinesPayload.examTopics.length
          : 0;
      } catch {
        issues.push("JSON อ่านไม่ได้");
      }
    } else {
      issues.push("ไม่มี content/exam-guidelines/{slug}.json");
    }

    const dbRow = await db.execute(sql`
      select
        a.slug,
        a.title as db_title,
        exists (
          select 1 from agency_exam_guideline_revisions r
          where r.agency_id = a.id and r.status = 'published'
        ) as has_published,
        (
          select count(*)::int from exam_syllabus_items s
          join agency_exam_guideline_revisions r on r.id = s.revision_id
          where r.agency_id = a.id and r.status = 'published' and s.kind = 'topic'
        ) as kind_topic_count
      from agencies a
      where a.slug = ${opt.slug}
      limit 1
    `);
    const row = ((dbRow.rows ?? dbRow) as Array<{
      slug: string;
      db_title: string;
      has_published: boolean;
      kind_topic_count: number;
    }>)[0];

    if (!row) issues.push("ไม่มีแถว agencies ใน DB");
    const titleMatch = Boolean(row && row.db_title === opt.title);
    if (row && !titleMatch) {
      issues.push(`ชื่อไม่ตรง home≠db ("${opt.title}"≠"${row.db_title}")`);
    }
    if (row && !row.has_published) issues.push("ยังไม่มีแนวทาง published");
    if (row && Number(row.kind_topic_count) <= 0) {
      issues.push("DB ไม่มี exam_syllabus_items kind=topic");
    }

    let apiStatus = 0;
    let uiTopicCount = 0;
    let apiTitle: string | null = null;
    try {
      const res = await fetch(
        `${BASE}/api/agencies/${encodeURIComponent(opt.slug)}/syllabus`,
      );
      apiStatus = res.status;
      const data = await res.json();
      if (!res.ok) {
        issues.push(`syllabus API ${res.status}: ${data.error ?? "fail"}`);
      } else {
        apiTitle = data.agency?.title ?? null;
        uiTopicCount = uniqueTopics(data.items ?? []).length;
        if (uiTopicCount <= 0) {
          issues.push("API 200 แต่ uniqueTopics ว่าง → การ์ดไม่แสดงรายวิชา");
        }
      }
    } catch (error) {
      issues.push(
        `fetch fail: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    const displayReady = apiStatus === 200 && uiTopicCount > 0;
    const hardIssues = issues.filter((i) => !i.startsWith("คำเตือน"));
    const pass =
      displayReady &&
      Boolean(row?.has_published) &&
      Number(row?.kind_topic_count ?? 0) > 0 &&
      hardIssues.length === 0;

    results.push({
      slug: opt.slug,
      homeTitle: opt.title,
      dbTitle: row?.db_title ?? null,
      titleMatch,
      hasJson,
      jsonTopicCount,
      hasPublished: Boolean(row?.has_published),
      dbTopicCount: Number(row?.kind_topic_count ?? 0),
      apiStatus,
      apiTitle,
      uiTopicCount,
      displayReady,
      pass,
      issues,
    });

    console.log(
      `[${pass ? "PASS" : "FAIL"}] ${opt.slug} json=${hasJson ? jsonTopicCount : "-"} dbTopics=${row?.kind_topic_count ?? 0} api=${apiStatus} uiTopics=${uiTopicCount}`,
    );
    for (const issue of issues) console.log(`       - ${issue}`);
  }

  const passed = results.filter((r) => r.pass);
  const failed = results.filter((r) => !r.pass);
  const noJson = results.filter((r) => !r.hasJson);
  const displayOk = results.filter((r) => r.displayReady);

  console.log("\n=== SUMMARY ===");
  console.log(`total: ${results.length}/24 expected`);
  console.log(`pass: ${passed.length}`);
  console.log(`fail: ${failed.length}`);
  console.log(`displayReady (card can show topics): ${displayOk.length}`);
  console.log(`missing guideline JSON file: ${noJson.length}`);
  if (failed.length) {
    console.log("\nFAIL:");
    for (const f of failed) {
      console.log(`- ${f.slug}: ${(f.issues as string[]).join("; ") || "?"}`);
    }
  }

  writeFileSync(
    "scripts/_audit-24-agencies-display.json",
    JSON.stringify({ base: BASE, results }, null, 2),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => closeScriptDb());
