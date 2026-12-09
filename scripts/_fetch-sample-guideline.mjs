import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { writeFileSync } from "node:fs";

config({ path: ".env.local" });
const sql = neon(process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL);
const rows = await sql`
  select a.slug, r.revision_no, r.title, r.guidelines_payload, r.ai_system_prompt,
    (select count(*)::int from exam_syllabus_items s where s.revision_id = r.id) as items
  from agency_exam_guideline_revisions r
  join agencies a on a.id = r.agency_id
  where r.status = 'published' and a.slug = 'drr'
  limit 1
`;
writeFileSync("tmp-drr-guideline.json", JSON.stringify(rows[0], null, 2));
const payload = rows[0].guidelines_payload || {};
console.log(
  JSON.stringify(
    {
      slug: rows[0].slug,
      title: rows[0].title,
      items: rows[0].items,
      keys: Object.keys(payload),
      examTopics: Array.isArray(payload.examTopics)
        ? payload.examTopics.length
        : 0,
      firstTopic: payload.examTopics?.[0],
    },
    null,
    2,
  ),
);
