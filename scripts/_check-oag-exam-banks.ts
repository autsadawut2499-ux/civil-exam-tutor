import { sql } from "drizzle-orm";
import { config } from "dotenv";
import { closeScriptDb, getScriptDb } from "../src/db/script-db";

config({ path: [".env.local", ".env"] });

async function main() {
  const db = getScriptDb();
  const banks = await db.execute(sql`
    select b.slug, b.title, b.bank_group, b.source_file_name, b.item_count,
      a.slug as agency_slug, a.title as agency_title
    from exam_guide_banks b
    left join agencies a on a.id = b.agency_id
    where b.agency_id is not null and a.slug = 'oag'
       or b.slug like '%prosecutor%'
    order by b.slug
  `);
  console.log("exam_guide_banks for oag/prosecutor:");
  console.log(JSON.stringify(banks.rows ?? banks, null, 2));

  const allGroups = await db.execute(sql`
    select bank_group, count(*)::int as n, sum(item_count)::int as items
    from exam_guide_banks group by bank_group order by bank_group
  `);
  console.log("\nall bank groups:", allGroups.rows ?? allGroups);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => closeScriptDb());
