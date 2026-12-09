import { submitExamAttempt } from "@/modules/exam/service";
import { readSessionId } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/http";

type RouteContext = { params: Promise<{ attemptId: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const sessionId = readSessionId(request);
    if (!sessionId) {
      return jsonError("Missing session id", 401);
    }
    const { attemptId } = await context.params;
    const result = await submitExamAttempt(attemptId, sessionId);
    return jsonOk(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 400);
  }
}