import { getAnalyticsDashboard } from "@/modules/analytics/service";
import { readSessionId } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const sessionId = readSessionId(request);
    if (!sessionId) {
      return jsonError("Missing session id", 401);
    }
    const url = new URL(request.url);
    const agencySlug = url.searchParams.get("agencySlug");
    const payload = await getAnalyticsDashboard(sessionId, {
      agencySlug: agencySlug || null,
    });
    return jsonOk(payload);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 500);
  }
}