import { z } from "zod";

import { startExamAttempt } from "@/modules/exam/service";
import { readSessionId } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/http";

const bodySchema = z.object({
  setId: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const sessionId = readSessionId(request);
    if (!sessionId) {
      return jsonError("Missing session id", 401);
    }
    const body = bodySchema.parse(await request.json());
    const session = await startExamAttempt({
      setId: body.setId,
      sessionId,
    });
    return jsonOk(session);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 500);
  }
}