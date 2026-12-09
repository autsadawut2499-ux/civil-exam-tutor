import { listLearnerExamHistory } from "@/modules/learner/service";
import { readSessionId } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const sessionId = readSessionId(request);
    if (!sessionId) {
      return jsonError("Missing session", 401);
    }
    const url = new URL(request.url);
    const limit = Math.min(
      50,
      Math.max(1, Number(url.searchParams.get("limit") ?? "20")),
    );
    const history = await listLearnerExamHistory(sessionId, limit);
    return jsonOk({ history });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 500);
  }
}