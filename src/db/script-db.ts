import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";

import * as schema from "./schema";

config({ path: [".env.local", ".env"] });

let pool: pg.Pool | null = null;

/** ใช้กับสคริปต์ CLI (seed) — เชื่อมตรงแบบ pg เหมือน drizzle-kit */
export function getScriptDb() {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }
  if (!pool) {
    pool = new pg.Pool({ connectionString: url, ssl: true });
  }
  return drizzle({ client: pool, schema });
}

export async function closeScriptDb() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}