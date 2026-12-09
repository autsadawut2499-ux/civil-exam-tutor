/** ทดสอบบันทึกหลายคลิปต่อหน่วยงาน */
import { config } from "dotenv";

config({ path: [".env.local", ".env"] });

const BASE = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const IDS = ["dQw4w9WgXcQ", "jNQXAC9IVRw", "9bZkp7q19f0"];

async function main() {
  const login = await fetch(`${BASE}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "501499" }),
  });
  const cookie = (login.headers.getSetCookie?.() || [])
    .map((c) => c.split(";")[0])
    .join("; ");
  if (!login.ok || !cookie) throw new Error("login failed");

  const res = await fetch(`${BASE}/api/admin/videos`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
    },
    body: JSON.stringify({
      agencySlug: "oag",
      videos: IDS.map((id, i) => ({
        title: `[multi] clip ${i + 1}`,
        category: "ทดสอบหลายคลิป",
        youtubeInput: `https://youtu.be/${id}`,
      })),
    }),
  });
  const body = await res.json();
  console.log("batch", res.status, {
    createdCount: body.createdCount,
    errors: body.errors,
    n: body.videos?.length,
  });

  const pub = await fetch(`${BASE}/api/agencies/oag/videos`);
  const pubBody = await pub.json();
  const multi = (pubBody.videos || []).filter((v: { title?: string }) =>
    String(v.title || "").startsWith("[multi]"),
  );
  console.log(
    "public multi",
    multi.length,
    multi.map((v: { title: string; youtubeVideoId: string }) => ({
      title: v.title,
      id: v.youtubeVideoId,
    })),
  );

  for (const v of multi) {
    await fetch(`${BASE}/api/admin/videos/${v.id}`, {
      method: "DELETE",
      headers: { Cookie: cookie },
    });
  }
  console.log(multi.length === 3 && res.ok ? "PASS multi videos" : "FAIL");
  if (!(multi.length === 3 && res.ok)) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
