import { and, desc, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";

import { getDb } from "@/db";
import { agencies, questionSetItems, questionSets } from "@/db/schema";
import { jsonError } from "@/lib/http";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const cleanSlug = slug.trim();
    if (!cleanSlug) {
      return jsonError("Missing agency slug", 400);
    }

    const db = getDb();
    const [agency] = await db
      .select({ id: agencies.id, title: agencies.title })
      .from(agencies)
      .where(eq(agencies.slug, cleanSlug))
      .limit(1);

    if (!agency) {
      return NextResponse.json(
        { sets: [] },
        { headers: { "Cache-Control": "no-store, max-age=0" } },
      );
    }

    const rows = await db
      .select({
        id: questionSets.id,
        title: questionSets.title,
        targetCount: questionSets.targetCount,
        createdAt: questionSets.createdAt,
        itemCount: sql<number>`(
          select count(*)::int from ${questionSetItems}
          where ${questionSetItems.setId} = ${questionSets.id}
        )`,
      })
      .from(questionSets)
      .where(
        and(
          eq(questionSets.agencyId, agency.id),
          eq(questionSets.status, "ready"),
        ),
      )
      .orderBy(desc(questionSets.createdAt))
      .limit(50);

    const sets = rows.map((row) => ({
      id: row.id,
      title: row.title,
      questionCount: Number(row.itemCount) || row.targetCount,
      createdAt: row.createdAt.toISOString(),
    }));

    return NextResponse.json(
      { sets },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 500);
  }
}
