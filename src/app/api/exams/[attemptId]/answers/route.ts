import { z } from "zod";

import { saveDraftAnswers } from "@/modules/exam/service";
import { readSessionId } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/http";

type RouteContext = { params: Promise<{ attemptId: string }> };

const bodySchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string().min(1),
      selectedKey: z.string().nullable(),
      timeSpentSec: z.number().int().min(0).nullable().optional(),
    }),
  ),
});

export async function PUT(request: Request, context: RouteContext) {
  try {
    const sessionId = readSessionId(request);
    if (!sessionId) {
      return jsonError("Missing session id", 401);
    }
    const { attemptId } = await context.params;
    const body = bodySchema.parse(await request.json());
    const result = await saveDraftAnswers(
      attemptId,
      sessionId,
      body.answers,
    );
    return jsonOk(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 400);
  }
}