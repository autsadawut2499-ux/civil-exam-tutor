/**
 * ทดสอบเซฟร่าง + resume attempt + ส่งหลังกลับมาทำต่อ
 * Usage: npx tsx scripts/e2e-oag-resume-draft.ts [baseUrl]
 */
import { randomUUID } from "node:crypto";
import { config } from "dotenv";
import { sql } from "drizzle-orm";
import { closeScriptDb, getScriptDb } from "../src/db/script-db";

config({ path: [".env.local", ".env"] });

const BASE = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const SESSION = randomUUID();
const H = {
  "Content-Type": "application/json",
  "x-exam-session-id": SESSION,
};

async function main() {
  const db = getScriptDb();
  const sets = await db.execute(sql`
    select qs.id from question_sets qs
    join agencies a on a.id = qs.agency_id
    where a.slug = 'oag' and qs.status = 'ready'
      and (select count(*) from question_set_items qi where qi.set_id = qs.id) >= 10
    order by qs.created_at desc limit 1
  `);
  const setId = ((sets.rows ?? sets) as Array<{ id: string }>)[0]?.id;
  if (!setId) throw new Error("no oag set");

  const start1 = await fetch(`${BASE}/api/exams/start`, {
    method: "POST",
    headers: H,
    body: JSON.stringify({ setId }),
  });
  const body1 = await start1.json();
  if (!start1.ok) throw new Error(JSON.stringify(body1));
  const attemptId = body1.attemptId as string;
  const questions = body1.questions as Array<{
    id: string;
    choices: Array<{ key: string }>;
  }>;
  const q0 = questions[0];
  const q1 = questions[1];
  const key0 = q0.choices[0].key;

  // จำลองทำค้าง: ตอบข้อแรก + เวลา
  const save1 = await fetch(`${BASE}/api/exams/${attemptId}/answers`, {
    method: "PUT",
    headers: H,
    body: JSON.stringify({
      answers: [
        { questionId: q0.id, selectedKey: key0, timeSpentSec: 12 },
        { questionId: q1.id, selectedKey: null, timeSpentSec: 3 },
      ],
    }),
  });
  if (!save1.ok) throw new Error(await save1.text());

  // start อีกครั้งชุดเดิม — ต้อง resume ไม่สร้างใหม่
  const start2 = await fetch(`${BASE}/api/exams/start`, {
    method: "POST",
    headers: H,
    body: JSON.stringify({ setId }),
  });
  const body2 = await start2.json();
  if (!start2.ok) throw new Error(JSON.stringify(body2));

  const sameAttempt = body2.attemptId === attemptId;
  const restored = body2.savedAnswers?.[q0.id] === key0;
  const timesOk = Number(body2.savedTimes?.[q0.id] ?? 0) >= 12;
  const stillInProgress = body2.status === "in_progress";

  // GET ตรง attempt — คำตอบยังอยู่
  const getMid = await fetch(`${BASE}/api/exams/${attemptId}`, { headers: H });
  const mid = await getMid.json();
  if (!getMid.ok) throw new Error(JSON.stringify(mid));
  const getRestored = mid.savedAnswers?.[q0.id] === key0;

  // ตอบข้อที่เหลือแล้วส่ง
  const payload = questions.map((q, i) => ({
    questionId: q.id,
    selectedKey: q.choices[i % q.choices.length]?.key ?? q.choices[0].key,
    timeSpentSec: 5 + (i % 7),
  }));
  const saveAll = await fetch(`${BASE}/api/exams/${attemptId}/answers`, {
    method: "PUT",
    headers: H,
    body: JSON.stringify({ answers: payload }),
  });
  if (!saveAll.ok) throw new Error(await saveAll.text());

  const submit = await fetch(`${BASE}/api/exams/${attemptId}/submit`, {
    method: "POST",
    headers: H,
  });
  const result = await submit.json();
  if (!submit.ok) throw new Error(JSON.stringify(result));

  // หลังส่ง: GET session ต้องบล็อก / start ต้องไม่ resume รอบนี้
  const getAfter = await fetch(`${BASE}/api/exams/${attemptId}`, {
    headers: H,
  });
  const afterBody = await getAfter.json();
  const blockedAsSubmitted =
    !getAfter.ok && /already submitted/i.test(String(afterBody.error ?? ""));

  const start3 = await fetch(`${BASE}/api/exams/start`, {
    method: "POST",
    headers: H,
    body: JSON.stringify({ setId }),
  });
  const body3 = await start3.json();
  if (!start3.ok) throw new Error(JSON.stringify(body3));
  const newAttemptAfterSubmit = body3.attemptId !== attemptId;
  const newIsInProgress = body3.status === "in_progress";

  const resultPage = await fetch(`${BASE}/api/exams/${attemptId}/result`, {
    headers: H,
  });
  const resultData = await resultPage.json();
  const resultOk =
    resultPage.ok &&
    typeof resultData.scorePercent === "number" &&
    Array.isArray(resultData.items ?? resultData.questions ?? resultData.answers);

  const checks = {
    sameAttempt,
    restored,
    timesOk,
    stillInProgress,
    getRestored,
    submitOk: submit.ok,
    scorePercent: result.scorePercent ?? resultData.scorePercent,
    blockedAsSubmitted,
    newAttemptAfterSubmit,
    newIsInProgress,
    resultOk,
  };

  console.log(checks);

  const pass =
    sameAttempt &&
    restored &&
    timesOk &&
    stillInProgress &&
    getRestored &&
    blockedAsSubmitted &&
    newAttemptAfterSubmit &&
    newIsInProgress &&
    resultOk;

  if (!pass) {
    process.exitCode = 1;
    console.log("FAIL resume draft");
  } else {
    console.log("PASS resume draft");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => closeScriptDb());
