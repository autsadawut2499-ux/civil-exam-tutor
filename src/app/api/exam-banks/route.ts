import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { agencies, examGuideBanks } from "@/db/schema";
import { EXAM_BANK_GROUP_LABELS } from "@/modules/exam-bank/catalog";
import { jsonError, jsonOk } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const group = new URL(request.url).searchParams.get("group");
    const db = getDb();

    const rows = await db
      .select({
        id: examGuideBanks.id,
        slug: examGuideBanks.slug,
        title: examGuideBanks.title,
        bankGroup: examGuideBanks.bankGroup,
        sourceFileName: examGuideBanks.sourceFileName,
        itemCount: examGuideBanks.itemCount,
        importedAt: examGuideBanks.importedAt,
        agencySlug: agencies.slug,
        agencyTitle: agencies.title,
      })
      .from(examGuideBanks)
      .leftJoin(agencies, eq(examGuideBanks.agencyId, agencies.id))
      .orderBy(examGuideBanks.bankGroup, examGuideBanks.title);

    const filtered = group
      ? rows.filter((r) => r.bankGroup === group)
      : rows;

    const byGroup = {
      professional_trade: filtered.filter(
        (r) => r.bankGroup === "professional_trade",
      ),
      law_regulations: filtered.filter(
        (r) => r.bankGroup === "law_regulations",
      ),
      agency_specific: filtered.filter(
        (r) => r.bankGroup === "agency_specific",
      ),
    };

    return jsonOk({
      groupLabels: EXAM_BANK_GROUP_LABELS,
      counts: {
        professional_trade: byGroup.professional_trade.length,
        law_regulations: byGroup.law_regulations.length,
        agency_specific: byGroup.agency_specific.length,
        total: filtered.length,
      },
      banks: filtered,
      byGroup,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 500);
  }
}