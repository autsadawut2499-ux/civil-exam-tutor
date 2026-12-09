import "server-only";

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

import * as schema from "./schema";

function requireDatabaseUrl(): string {
  // Neon HTTP driver: unpooled URL is reliable when the pooler endpoint is unreachable locally.
  const url =
    process.env.DATABASE_URL_UNPOOLED?.trim() ||
    process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      "DATABASE_URL or DATABASE_URL_UNPOOLED must be set in the environment",
    );
  }
  return url;
}

export function getDb() {
  const sql = neon(requireDatabaseUrl());
  return drizzle({ client: sql, schema });
}

export type Db = ReturnType<typeof getDb>;