import { AGENCY_CATALOG } from "@/modules/agencies/catalog";
import { listAgenciesWithStats } from "@/modules/agencies/repository";
import { jsonError, jsonOk } from "@/lib/http";

export async function GET() {
  try {
    const agencies = await listAgenciesWithStats();
    return jsonOk({
      agencies,
      catalogCount: AGENCY_CATALOG.length,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 500);
  }
}