/**
 * เทสต์ความพร้อมโฟลว์สร้างข้อสอบของ 24 หน่วยงานหน้าแรก (ไม่เรียก Gemini)
 * วิธี: dry-run ผ่าน API จริง + ตรวจ DB (ชื่อ / syllabus / แผน 100 ข้อ / กันซ้ำ / สถานะปุ่ม)
 *
 * Usage: npx tsx scripts/audit-home-agencies-flow.ts [baseUrl]
 */
import { sql } from "drizzle-orm";
import { config } from "dotenv";

import { HOME_AGENCY_OPTIONS } from "../src/components/home/agency-home-options";
import { AGENCY_CATALOG } from "../src/modules/agencies/catalog";
import { closeScriptDb, getScriptDb } from "../src/db/script-db";

config({ path: [".env.local", ".env"] });

const BASE = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");

type SyllabusTopic = {
  syllabus_item_id: number;
  title: string;
  kind?: string;
};

/** Mirror ExamCreateCard.uniqueTopics */
function uniqueTopics(items: SyllabusTopic[]): SyllabusTopic[] {
  const byId = new Map<number, SyllabusTopic>();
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

/** Mirror planBalancedTopicRounds (question-bank.ts) — no server-only import */
function planBalancedTopicRounds(
  syllabusItems: Array<{ syllabus_item_id: number }>,
  totalCount: number,
  options?: { targetTopicCount?: number },
): Array<{ syllabus_item_id: number; count: number }> {
  const targetTopicCount = options?.targetTopicCount ?? 10;
  if (syllabusItems.length === 0 || totalCount <= 0) return [];
  const picked: Array<{ syllabus_item_id: number }> = [];
  for (const item of syllabusItems) {
    if (picked.length >= Math.min(targetTopicCount, syllabusItems.length)) break;
    if (!picked.some((p) => p.syllabus_item_id === item.syllabus_item_id)) {
      picked.push(item);
    }
  }
  const n = picked.length;
  const base = Math.floor(totalCount / n);
  let rem = totalCount - base * n;
  return picked.map((item) => {
    const extra = rem > 0 ? 1 : 0;
    if (rem > 0) rem -= 1;
    return {
      syllabus_item_id: item.syllabus_item_id,
      count: Math.max(1, base + extra),
    };
  });
}

type AgencyResult = {
  slug: string;
  homeTitle: string;
  dbTitle: string | null;
  apiTitle: string | null;
  titleMatchHomeDb: boolean;
  titleMatchHomeApi: boolean;
  inCatalog: boolean;
  syllabusHttp: number;
  syllabusItemCount: number;
  uiTopicCount: number;
  kindTopicCount: number;
  createPrecheckHttp: number;
  createPrecheckOk: boolean;
  createPrecheckError: string | null;
  genSyllabusCount: number;
  planRounds: number;
  planTotalQs: number;
  bankFingerprints: number;
  buttonEnabled: boolean;
  pass: boolean;
  issues: string[];
};

async function fetchJson(path: string): Promise<{ status: number; body: any }> {
  const res = await fetch(`${BASE}${path}`);
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { status: res.status, body };
}

async function main() {
  const db = getScriptDb();
  console.log(`METHOD: dry-run (no Gemini / no 100Q generation)`);
  console.log(`BASE: ${BASE}`);
  console.log(`AGENCIES: ${HOME_AGENCY_OPTIONS.length}`);
  console.log("");

  const catalogSlugs = new Set<string>(AGENCY_CATALOG.map((a) => a.slug));

  const dbRows = await db.execute(sql`
    select
      a.slug,
      a.title as db_title,
      a.id as agency_id,
      exists (
        select 1 from agency_exam_guideline_revisions r
        where r.agency_id = a.id and r.status = 'published'
      ) as has_published,
      (
        select count(*)::int from exam_syllabus_items s
        join agency_exam_guideline_revisions r on r.id = s.revision_id
        where r.agency_id = a.id and r.status = 'published' and s.kind = 'topic'
      ) as kind_topic_count,
      (
        select count(*)::int from exam_syllabus_items s
        join agency_exam_guideline_revisions r on r.id = s.revision_id
        where r.agency_id = a.id and r.status = 'published'
      ) as syllabus_row_count,
      (
        select count(*)::int from questions q
        where q.agency_id = a.id and q.stem is not null
      ) as bank_question_count
    from agencies a
  `);

  const bySlug = new Map<string, any>();
  for (const row of (dbRows.rows ?? dbRows) as any[]) {
    bySlug.set(row.slug, row);
  }

  const results: AgencyResult[] = [];

  for (const opt of HOME_AGENCY_OPTIONS) {
    const issues: string[] = [];
    const row = bySlug.get(opt.slug);
    const dbTitle = row?.db_title ?? null;
    const kindTopicCount = Number(row?.kind_topic_count ?? 0);
    const bankFingerprints = Number(row?.bank_question_count ?? 0);
    const inCatalog = catalogSlugs.has(opt.slug);

    if (!row) issues.push("ไม่มีแถว agencies ใน DB");
    if (!inCatalog) issues.push("ไม่อยู่ใน AGENCY_CATALOG (Zod generate จะ reject)");

    const titleMatchHomeDb = Boolean(dbTitle && dbTitle === opt.title);
    if (dbTitle && !titleMatchHomeDb) {
      issues.push(`ชื่อไม่แมตช์ home≠db ("${opt.title}" ≠ "${dbTitle}")`);
    }

    const syllabus = await fetchJson(
      `/api/agencies/${encodeURIComponent(opt.slug)}/syllabus`,
    );
    const apiTitle = syllabus.body?.agency?.title ?? null;
    const items = (syllabus.body?.items ?? []) as SyllabusTopic[];
    const uiTopics = uniqueTopics(items);
    const titleMatchHomeApi = Boolean(apiTitle && apiTitle === opt.title);

    if (syllabus.status !== 200) {
      issues.push(`syllabus HTTP ${syllabus.status}: ${syllabus.body?.error ?? "fail"}`);
    } else if (uiTopics.length === 0) {
      issues.push("syllabus 200 แต่ uniqueTopics ว่าง → ปุ่มสร้างข้อสอบ disabled");
    }
    if (apiTitle && !titleMatchHomeApi) {
      issues.push(`ชื่อไม่แมตช์ home≠api ("${opt.title}" ≠ "${apiTitle}")`);
    }
    if (syllabus.status === 200 && kindTopicCount === 0 && uiTopics.length > 0) {
      issues.push(
        `คำเตือน: DB kind=topic=0 แต่ UI ใช้ fallback จากชนิดอื่น (${uiTopics.length})`,
      );
    }

    const precheck = await fetchJson(
      `/api/agencies/${encodeURIComponent(opt.slug)}/exam-guidelines/generation-prompt?question_count=100`,
    );
    const createPrecheckOk = precheck.status === 200;
    const createPrecheckError = createPrecheckOk
      ? null
      : String(precheck.body?.error ?? `HTTP ${precheck.status}`);
    if (!createPrecheckOk) {
      issues.push(`create precheck fail: ${createPrecheckError}`);
    }

    const genItems = (precheck.body?.syllabusItems ?? []) as Array<{
      syllabus_item_id: number;
    }>;
    const plan = createPrecheckOk
      ? planBalancedTopicRounds(genItems, 100, { targetTopicCount: 10 })
      : [];
    const planTotalQs = plan.reduce((s, p) => s + p.count, 0);
    if (createPrecheckOk && (plan.length === 0 || planTotalQs !== 100)) {
      issues.push(
        `แผนรอบสร้างข้อสอบผิดปกติ rounds=${plan.length} totalQs=${planTotalQs}`,
      );
    }

    // กันซ้ำ: ฟังก์ชันโหลด fingerprints ได้แม้คลังว่าง (สถานะปกติหลังลบ demo)
    // fail เฉพาะเมื่อโค้ด path ใช้ไม่ได้ — ตรวจผ่าน create precheck + catalog
    const buttonEnabled =
      syllabus.status === 200 && uiTopics.length > 0 && inCatalog;

    if (!buttonEnabled && !issues.some((i) => i.includes("ปุ่ม"))) {
      if (!inCatalog) {
        /* already noted */
      } else if (uiTopics.length === 0) {
        /* already noted */
      } else {
        issues.push("ปุ่มสร้างข้อสอบจะถูกปิด");
      }
    }

    // pass = UI พร้อมกด + precheck สร้างข้อสอบผ่าน + แผน 100 ข้อครบ + ชื่อ home/db ตรง
    const hardFails = issues.filter((i) => !i.startsWith("คำเตือน:"));
    const pass =
      buttonEnabled &&
      createPrecheckOk &&
      plan.length > 0 &&
      planTotalQs === 100 &&
      titleMatchHomeDb &&
      hardFails.length === 0;

    results.push({
      slug: opt.slug,
      homeTitle: opt.title,
      dbTitle,
      apiTitle,
      titleMatchHomeDb,
      titleMatchHomeApi,
      inCatalog,
      syllabusHttp: syllabus.status,
      syllabusItemCount: items.length,
      uiTopicCount: uiTopics.length,
      kindTopicCount,
      createPrecheckHttp: precheck.status,
      createPrecheckOk,
      createPrecheckError,
      genSyllabusCount: genItems.length,
      planRounds: plan.length,
      planTotalQs,
      bankFingerprints,
      buttonEnabled,
      pass,
      issues,
    });

    const mark = pass ? "PASS" : "FAIL";
    console.log(
      `[${mark}] ${opt.slug} | uiTopics=${uiTopics.length} kindTopics=${kindTopicCount} precheck=${precheck.status} plan=${plan.length}x→${planTotalQs} bank=${bankFingerprints} btn=${buttonEnabled}`,
    );
    if (issues.length) {
      for (const issue of issues) console.log(`       - ${issue}`);
    }
  }

  const passed = results.filter((r) => r.pass);
  const failed = results.filter((r) => !r.pass);
  const warningsOnly = results.filter(
    (r) =>
      !r.pass &&
      r.issues.length > 0 &&
      r.issues.every((i) => i.startsWith("คำเตือน:")),
  );

  console.log("\n=== SUMMARY ===");
  console.log(`pass: ${passed.length}/${results.length}`);
  console.log(`fail: ${failed.length}/${results.length}`);
  if (failed.length) {
    console.log("\nFAIL list:");
    for (const f of failed) {
      console.log(`- ${f.slug} (${f.homeTitle}): ${f.issues.join("; ") || "unknown"}`);
    }
  }
  if (warningsOnly.length) {
    console.log("\n(warnings-only subset counted in fail above)");
  }

  // machine-readable for follow-up
  const outPath = "scripts/_audit-home-agencies-result.json";
  const { writeFileSync } = await import("node:fs");
  writeFileSync(outPath, JSON.stringify({ base: BASE, method: "dry-run-no-gemini", results }, null, 2));
  console.log(`\nWrote ${outPath}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => closeScriptDb());
