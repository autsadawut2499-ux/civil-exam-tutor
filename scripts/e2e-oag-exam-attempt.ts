/**
 * E2E ทำข้อสอบจริงชุด oag ที่มีอยู่แล้ว — ไม่แก้แอป
 * Usage: npx tsx scripts/e2e-oag-exam-attempt.ts [baseUrl]
 */
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { config } from "dotenv";
import { sql } from "drizzle-orm";

import { closeScriptDb, getScriptDb } from "../src/db/script-db";

config({ path: [".env.local", ".env"] });

const BASE = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const SESSION = randomUUID();
const HEADERS = {
  "Content-Type": "application/json",
  "x-exam-session-id": SESSION,
};

type PublicQ = {
  id: string;
  ordinal: number;
  stem: string;
  choices: Array<{ key: string; label: string }>;
  correctKey?: string;
  explanation?: string;
};

async function main() {
  const db = getScriptDb();
  const report: Record<string, unknown> = { session: SESSION, steps: [] };
  const log = (step: string, data?: unknown) => {
    console.log(`\n=== ${step} ===`);
    if (data !== undefined) console.log(data);
    (report.steps as unknown[]).push({ step, data });
  };

  // 1) หาชุดข้อสอบ oag พร้อม 100 ข้อ
  const sets = await db.execute(sql`
    select qs.id, qs.title, qs.target_count,
      (select count(*)::int from question_set_items qi where qi.set_id = qs.id) as item_count
    from question_sets qs
    join agencies a on a.id = qs.agency_id
    where a.slug = 'oag' and qs.status = 'ready'
    order by qs.created_at desc
    limit 5
  `);
  const setRows = (sets.rows ?? sets) as Array<{
    id: string;
    title: string;
    target_count: number;
    item_count: number;
  }>;
  log("available oag sets", setRows);
  const set = setRows.find((s) => Number(s.item_count) >= 10) ?? setRows[0];
  if (!set) throw new Error("ไม่พบชุดข้อสอบ oag");
  log("using set", set);

  // คำตอบจริงจาก DB (สำหรับจำลองถูก/ผิด — ไม่ผ่าน API ทำข้อสอบ)
  const truth = await db.execute(sql`
    select q.id as question_id, qi.ordinal, q.correct_key, q.explanation,
      left(q.stem, 80) as stem_preview,
      q.choices
    from question_set_items qi
    join questions q on q.id = qi.question_id
    where qi.set_id = ${set.id}
    order by qi.ordinal
  `);
  const truthRows = (truth.rows ?? truth) as Array<{
    question_id: string;
    ordinal: number;
    correct_key: string;
    explanation: string;
    stem_preview: string;
    choices: Array<{ key: string; label: string }>;
  }>;
  log("truth question count", truthRows.length);

  // 2) เริ่มทำข้อสอบ
  const startRes = await fetch(`${BASE}/api/exams/start`, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({ setId: set.id }),
  });
  const startBody = await startRes.json();
  if (!startRes.ok) throw new Error(`start ${startRes.status}: ${JSON.stringify(startBody)}`);
  const attemptId = startBody.attemptId as string;
  log("start attempt", {
    status: startRes.status,
    attemptId,
    totalQuestions: startBody.totalQuestions,
    questionCount: startBody.questions?.length,
  });

  // 3) โหลด session — ตรวจไม่มีเฉลย
  const sessionRes = await fetch(`${BASE}/api/exams/${attemptId}`, {
    headers: HEADERS,
  });
  const session = await sessionRes.json();
  if (!sessionRes.ok) throw new Error(`session ${sessionRes.status}`);
  const questions = (session.questions ?? []) as PublicQ[];
  const leaked = questions.filter(
    (q) => q.correctKey != null || (q.explanation != null && String(q.explanation).length > 0),
  );
  log("session load", {
    status: sessionRes.status,
    total: session.totalQuestions,
    loaded: questions.length,
    statusField: session.status,
    leakedCorrectOrExplanation: leaked.length,
    sampleKeys: questions[0] ? Object.keys(questions[0]) : [],
  });

  // แผนตอบ: ~40% ถูก, ~40% ผิด, ~20% ว่าง (อย่างน้อยอย่างละ 1 ถ้าจำนวนพอ)
  const n = questions.length;
  const plan: Array<{
    questionId: string;
    ordinal: number;
    selectedKey: string | null;
    expected: "correct" | "wrong" | "blank";
    correctKey: string;
  }> = [];

  for (let i = 0; i < n; i += 1) {
    const q = questions[i]!;
    const t = truthRows.find((r) => r.question_id === q.id);
    if (!t) throw new Error(`missing truth for ${q.id}`);
    const correct = String(t.correct_key).toLowerCase();
    const wrong =
      (q.choices || []).map((c) => c.key.toLowerCase()).find((k) => k !== correct) ??
      null;
    let selectedKey: string | null = null;
    let expected: "correct" | "wrong" | "blank" = "blank";
    const bucket = i % 5; // 0,1 = correct; 2,3 = wrong; 4 = blank
    if (bucket <= 1) {
      selectedKey = correct;
      expected = "correct";
    } else if (bucket <= 3) {
      selectedKey = wrong;
      expected = wrong ? "wrong" : "blank";
    } else {
      selectedKey = null;
      expected = "blank";
    }
    plan.push({
      questionId: q.id,
      ordinal: q.ordinal,
      selectedKey,
      expected,
      correctKey: correct,
    });
  }

  const expectedCorrect = plan.filter((p) => p.expected === "correct").length;
  const expectedWrong = plan.filter((p) => p.expected === "wrong").length;
  const expectedBlank = plan.filter((p) => p.expected === "blank").length;
  log("answer plan", {
    total: n,
    expectedCorrect,
    expectedWrong,
    expectedBlank,
    scorePercentExpected: Math.round((expectedCorrect / n) * 100),
  });

  // 4) บันทึกคำตอบ (draft) พร้อมเวลา
  const answersPayload = plan.map((p, idx) => ({
    questionId: p.questionId,
    selectedKey: p.selectedKey,
    timeSpentSec: 5 + (idx % 20),
  }));
  const putRes = await fetch(`${BASE}/api/exams/${attemptId}/answers`, {
    method: "PUT",
    headers: HEADERS,
    body: JSON.stringify({ answers: answersPayload }),
  });
  const putBody = await putRes.json().catch(() => null);
  if (!putRes.ok) throw new Error(`answers ${putRes.status}: ${JSON.stringify(putBody)}`);
  log("save draft answers", { status: putRes.status, ok: putBody?.ok ?? putBody });

  // ตรวจ session อีกครั้งหลังตอบ — ยังไม่ควรมีเฉลย
  const midRes = await fetch(`${BASE}/api/exams/${attemptId}`, { headers: HEADERS });
  const mid = await midRes.json();
  const midQs = (mid.questions ?? []) as PublicQ[];
  const midLeak = midQs.filter(
    (q) => q.correctKey != null || (q.explanation != null && String(q.explanation).length > 0),
  );
  const savedCount = Object.values(mid.savedAnswers ?? {}).filter(
    (v) => v != null && String(v).length > 0,
  ).length;
  log("mid-exam session", {
    status: midRes.status,
    savedNonNull: savedCount,
    leaked: midLeak.length,
  });

  // 5) ส่งข้อสอบ
  const submitRes = await fetch(`${BASE}/api/exams/${attemptId}/submit`, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({}),
  });
  const submitBody = await submitRes.json();
  if (!submitRes.ok) {
    throw new Error(`submit ${submitRes.status}: ${JSON.stringify(submitBody)}`);
  }
  log("submit response summary", {
    status: submitRes.status,
    correctCount: submitBody.correctCount,
    totalQuestions: submitBody.totalQuestions,
    scorePercent: submitBody.scorePercent,
    answersLen: submitBody.answers?.length,
  });

  // 6) ดึงผลอีกครั้งผ่าน result API
  const resultRes = await fetch(`${BASE}/api/exams/${attemptId}/result`, {
    headers: HEADERS,
  });
  const result = await resultRes.json();
  if (!resultRes.ok) throw new Error(`result ${resultRes.status}`);

  const answers = (result.answers ?? []) as Array<{
    questionId: string;
    ordinal: number;
    selectedKey: string | null;
    correctKey: string;
    isCorrect: boolean;
    explanation: string;
    stem: string;
  }>;

  let matchPlan = 0;
  let wrongWithExplanation = 0;
  let wrongMissingExplanation = 0;
  let wrongShowSelected = 0;
  let wrongShowCorrect = 0;
  const mismatches: string[] = [];

  for (const a of answers) {
    const p = plan.find((x) => x.questionId === a.questionId);
    if (!p) continue;
    const actual: "correct" | "wrong" | "blank" = a.isCorrect
      ? "correct"
      : a.selectedKey == null || a.selectedKey === ""
        ? "blank"
        : "wrong";
    if (actual === p.expected) matchPlan += 1;
    else {
      mismatches.push(
        `ord ${a.ordinal}: expected ${p.expected} got ${actual} selected=${a.selectedKey} correct=${a.correctKey}`,
      );
    }
    if (actual === "wrong" || (p.expected === "wrong" && !a.isCorrect)) {
      if (a.explanation && a.explanation.trim().length > 0) wrongWithExplanation += 1;
      else wrongMissingExplanation += 1;
      if (a.selectedKey) wrongShowSelected += 1;
      if (a.correctKey) wrongShowCorrect += 1;
    }
  }

  const actualCorrect = answers.filter((a) => a.isCorrect).length;
  const actualBlank = answers.filter(
    (a) => !a.isCorrect && (a.selectedKey == null || a.selectedKey === ""),
  ).length;
  const actualWrong = answers.length - actualCorrect - actualBlank;

  const scoreOk =
    Number(result.correctCount) === expectedCorrect &&
    Number(result.correctCount) === actualCorrect &&
    Number(result.scorePercent) === Math.round((expectedCorrect / n) * 100);

  log("result verification", {
    resultStatus: resultRes.status,
    correctCount: result.correctCount,
    totalQuestions: result.totalQuestions,
    scorePercent: result.scorePercent,
    actualCorrect,
    actualWrong,
    actualBlank,
    expectedCorrect,
    expectedWrong,
    expectedBlank,
    planMatches: `${matchPlan}/${answers.length}`,
    scoreOk,
    wrongWithExplanation,
    wrongMissingExplanation,
    wrongShowSelected,
    wrongShowCorrect,
    sampleWrong: answers
      .filter((a) => !a.isCorrect && a.selectedKey)
      .slice(0, 2)
      .map((a) => ({
        ordinal: a.ordinal,
        selectedKey: a.selectedKey,
        correctKey: a.correctKey,
        explanationLen: a.explanation?.length ?? 0,
        explanationPreview: (a.explanation ?? "").slice(0, 120),
      })),
    mismatches: mismatches.slice(0, 10),
  });

  // ตรวจว่า submit แล้ว GET session ถูกบล็อก
  const afterRes = await fetch(`${BASE}/api/exams/${attemptId}`, { headers: HEADERS });
  const afterBody = await afterRes.json().catch(() => null);
  log("post-submit session GET", {
    status: afterRes.status,
    error: afterBody?.error ?? afterBody,
  });

  const pass =
    leaked.length === 0 &&
    midLeak.length === 0 &&
    questions.length === n &&
    n === truthRows.length &&
    scoreOk &&
    matchPlan === answers.length &&
    wrongMissingExplanation === 0 &&
    mismatches.length === 0;

  report.pass = pass;
  report.attemptId = attemptId;
  report.setId = set.id;
  writeFileSync(
    "scripts/_e2e-oag-exam-result.json",
    JSON.stringify(report, null, 2),
  );

  console.log(`\n${pass ? "PASS" : "FAIL"}: E2E oag exam attempt`);
  if (!pass) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => closeScriptDb());
