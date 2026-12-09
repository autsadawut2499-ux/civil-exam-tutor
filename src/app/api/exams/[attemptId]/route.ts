import { getExamSession } from "@/modules/exam/service";
import { readSessionId } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/http";

type RouteContext = { params: Promise<{ attemptId: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const sessionId = readSessionId(request);
    if (!sessionId) {
      return jsonError("Missing session id", 401);
    }
    const { attemptId } = await context.params;
    const session = await getExamSession(attemptId, sessionId);
    return jsonOk(session);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 404);
  }
}