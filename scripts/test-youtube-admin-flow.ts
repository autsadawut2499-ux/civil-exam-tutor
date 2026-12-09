/**
 * ทดสอบ parse + บันทึก/แสดงคลิป YouTube ผ่าน admin API (ไม่แก้แอป)
 * Usage: npx tsx scripts/test-youtube-admin-flow.ts [baseUrl]
 */
import { config } from "dotenv";
import { sql } from "drizzle-orm";

import { closeScriptDb, getScriptDb } from "../src/db/script-db";
import { parseYouTubeInput } from "../src/modules/videos/youtube";

config({ path: [".env.local", ".env"] });

const BASE = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const SAMPLE_ID = "dQw4w9WgXcQ"; // public YouTube sample id (Rick Astley) — ใช้ทดสอบ embed เท่านั้น

type Case = { name: string; input: string; expectId: string | null };

const CASES: Case[] = [
  { name: "watch", input: `https://www.youtube.com/watch?v=${SAMPLE_ID}`, expectId: SAMPLE_ID },
  {
    name: "watch+params",
    input: `https://www.youtube.com/watch?v=${SAMPLE_ID}&t=30s&list=PLtest`,
    expectId: SAMPLE_ID,
  },
  { name: "youtu.be", input: `https://youtu.be/${SAMPLE_ID}`, expectId: SAMPLE_ID },
  { name: "youtu.be+si", input: `https://youtu.be/${SAMPLE_ID}?si=abc`, expectId: SAMPLE_ID },
  { name: "embed", input: `https://www.youtube.com/embed/${SAMPLE_ID}`, expectId: SAMPLE_ID },
  {
    name: "nocookie-embed",
    input: `https://www.youtube-nocookie.com/embed/${SAMPLE_ID}`,
    expectId: SAMPLE_ID,
  },
  { name: "shorts", input: `https://www.youtube.com/shorts/${SAMPLE_ID}`, expectId: SAMPLE_ID },
  { name: "live", input: `https://www.youtube.com/live/${SAMPLE_ID}`, expectId: SAMPLE_ID },
  { name: "m.youtube", input: `https://m.youtube.com/watch?v=${SAMPLE_ID}`, expectId: SAMPLE_ID },
  { name: "bare-host", input: `youtube.com/watch?v=${SAMPLE_ID}`, expectId: SAMPLE_ID },
  { name: "id-only", input: SAMPLE_ID, expectId: SAMPLE_ID },
  { name: "old-/v/", input: `https://www.youtube.com/v/${SAMPLE_ID}`, expectId: null },
  {
    name: "iframe-html",
    input: `<iframe src="https://www.youtube.com/embed/${SAMPLE_ID}"></iframe>`,
    expectId: null,
  },
  { name: "garbage", input: "https://example.com/video", expectId: null },
];

async function main() {
  const report: Record<string, unknown> = { parse: [], api: {}, display: {} };

  console.log("=== 1) parseYouTubeInput formats ===");
  let parsePass = 0;
  for (const c of CASES) {
    const parsed = parseYouTubeInput(c.input);
    const got = parsed?.videoId ?? null;
    const ok = got === c.expectId;
    if (ok) parsePass += 1;
    const row = {
      name: c.name,
      ok,
      expectId: c.expectId,
      got,
      embedUrl: parsed?.embedUrl ?? null,
    };
    (report.parse as unknown[]).push(row);
    console.log(`${ok ? "PASS" : "FAIL"} ${c.name}`, row);
  }
  console.log(`parse ${parsePass}/${CASES.length}`);

  console.log("\n=== 2) admin login + create + public list ===");
  const login = await fetch(`${BASE}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "501499" }),
  });
  const setCookie = login.headers.getSetCookie?.() ?? [];
  const cookieHeader =
    setCookie.map((c) => c.split(";")[0]).join("; ") ||
    (() => {
      const raw = login.headers.get("set-cookie");
      return raw ? raw.split(",")[0].split(";")[0] : "";
    })();
  if (!login.ok || !cookieHeader) {
    throw new Error(`admin login failed: ${login.status} ${await login.text()}`);
  }
  console.log("login OK");

  const db = getScriptDb();
  const agencyRows = await db.execute(sql`
    select slug from agencies order by sort_order nulls last, title limit 1
  `);
  const agencySlug = ((agencyRows.rows ?? agencyRows) as Array<{ slug: string }>)[0]
    ?.slug;
  if (!agencySlug) throw new Error("no agency");

  const formatsToSave = [
    { label: "watch", input: `https://www.youtube.com/watch?v=${SAMPLE_ID}` },
    { label: "youtu.be", input: `https://youtu.be/${SAMPLE_ID}` },
    { label: "embed", input: `https://www.youtube.com/embed/${SAMPLE_ID}` },
  ];

  const createdIds: string[] = [];
  for (const f of formatsToSave) {
    // unique video per format by using same id will collide on unique index —
    // so only first create with SAMPLE_ID; others expect conflict or we use delete between
    if (createdIds.length > 0) {
      for (const id of createdIds) {
        await fetch(`${BASE}/api/admin/videos/${id}`, {
          method: "DELETE",
          headers: { Cookie: cookieHeader },
        });
      }
      createdIds.length = 0;
    }

    const title = `[test] youtube ${f.label} ${Date.now()}`;
    const res = await fetch(`${BASE}/api/admin/videos`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader,
      },
      body: JSON.stringify({
        agencySlug,
        title,
        category: "ทดสอบ",
        youtubeInput: f.input,
      }),
    });
    const body = await res.json();
    const ok =
      res.ok &&
      body.video?.youtubeVideoId === SAMPLE_ID &&
      body.video?.embedUrl === `https://www.youtube.com/embed/${SAMPLE_ID}`;
    console.log(`${ok ? "PASS" : "FAIL"} save ${f.label}`, {
      status: res.status,
      video: body.video ?? body,
    });
    (report.api as Record<string, unknown>)[f.label] = {
      ok,
      status: res.status,
      video: body.video ?? body,
    };
    if (body.video?.id) createdIds.push(body.video.id);
  }

  // keep one video for display check
  if (createdIds.length === 0) {
    const title = `[test] youtube display ${Date.now()}`;
    const res = await fetch(`${BASE}/api/admin/videos`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader,
      },
      body: JSON.stringify({
        agencySlug,
        title,
        category: "ทดสอบ",
        youtubeInput: `https://youtu.be/${SAMPLE_ID}`,
      }),
    });
    const body = await res.json();
    if (body.video?.id) createdIds.push(body.video.id);
  }

  const publicList = await fetch(
    `${BASE}/api/agencies/${encodeURIComponent(agencySlug)}/videos`,
  );
  const publicBody = await publicList.json();
  const found = (publicBody.videos ?? []).find(
    (v: { youtubeVideoId?: string; embedUrl?: string }) =>
      v.youtubeVideoId === SAMPLE_ID,
  );
  const displayOk =
    publicList.ok &&
    !!found &&
    found.embedUrl === `https://www.youtube.com/embed/${SAMPLE_ID}`;
  console.log(`${displayOk ? "PASS" : "FAIL"} public agency videos`, {
    status: publicList.status,
    found,
  });
  report.display = { ok: displayOk, found, agencySlug };

  // DB row check
  const dbCheck = await db.execute(sql`
    select youtube_video_id, embed_url, is_published, title
    from tutorial_videos
    where youtube_video_id = ${SAMPLE_ID}
    order by created_at desc
    limit 1
  `);
  const dbRow = ((dbCheck.rows ?? dbCheck) as Array<Record<string, unknown>>)[0];
  console.log("DB row", dbRow);
  report.db = dbRow;

  // cleanup test clips with this sample id created in this run
  for (const id of createdIds) {
    await fetch(`${BASE}/api/admin/videos/${id}`, {
      method: "DELETE",
      headers: { Cookie: cookieHeader },
    });
  }
  // also delete any leftover [test] rows for this id
  await db.execute(sql`
    delete from tutorial_videos
    where youtube_video_id = ${SAMPLE_ID}
      and title like '[test]%'
  `);

  const allParseOk = parsePass === CASES.length;
  // old-/v/ and iframe-html expected null — those "PASS" when expect null
  const savesOk = Object.values(report.api as Record<string, { ok: boolean }>).every(
    (x) => x.ok,
  );
  const overall = allParseOk && savesOk && displayOk;
  console.log("\n=== SUMMARY ===");
  console.log(
    overall
      ? "OVERALL PASS (unsupported formats correctly rejected)"
      : "OVERALL FAIL — see details above",
  );
  console.log(
    JSON.stringify(
      {
        parsePass: `${parsePass}/${CASES.length}`,
        savesOk,
        displayOk,
        unsupportedCorrectlyRejected: ["old-/v/", "iframe-html", "garbage"],
      },
      null,
      2,
    ),
  );
  if (!overall) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => closeScriptDb());
