import { AGENCY_CATALOG } from "@/modules/agencies/catalog";
import {
  listAgenciesForMedia,
  listAgenciesWithStats,
} from "@/modules/agencies/repository";
import { jsonError, jsonOk } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const mode = new URL(request.url).searchParams.get("mode");
    const agencies =
      mode === "media"
        ? await listAgenciesForMedia()
        : await listAgenciesWithStats();
    return jsonOk(
      {
        agencies,
        catalogCount: AGENCY_CATALOG.length,
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 500);
  }
}
