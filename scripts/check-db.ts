import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";

config({ path: [".env.local", ".env"] });

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL missing");
  process.exit(1);
}

const sql = neon(url);

async function main() {
  const tables = await sql`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name
  `;
  console.log(
    "tables:",
    tables.map((r) => String(r.table_name ?? "")).join(", "),
  );
  const lp = await sql`SELECT count(*)::int AS n FROM learner_profiles`;
  console.log("learner_profiles count:", lp);
}

main().catch((e) => {
  console.error("DB error:", e);
  process.exit(1);
});