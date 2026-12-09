import { listWrongQuestionsForSession } from "@/modules/review/service";
import { readSessionId } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const sessionId = readSessionId(request);
    if (!sessionId) {
      return jsonError("Missing session id", 401);
    }
    const url = new URL(request.url);
    const subjectSlug = url.searchParams.get("subject") ?? undefined;
    const agencySlug = url.searchParams.get("agency") ?? undefined;
    const groups = await listWrongQuestionsForSession(sessionId, {
      subjectSlug,
      agencySlug,
    });
    return jsonOk({ groups });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 500);
  }
}