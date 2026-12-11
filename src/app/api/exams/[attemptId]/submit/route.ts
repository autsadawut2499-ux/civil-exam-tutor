import { z } from "zod";

import { submitExamAttempt } from "@/modules/exam/service";
import { readSessionId } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/http";

type RouteContext = { params: Promise<{ attemptId: string }> };

const submitBodySchema = z
  .object({
    answers: z
      .array(
        z.object({
          questionId: z.string().min(1),
          selectedKey: z.string().nullable(),
          timeSpentSec: z.number().int().min(0).nullable().optional(),
        }),
      )
      .optional(),
  })
  .optional();

export async function POST(request: Request, context: RouteContext) {
  try {
    const sessionId = readSessionId(request);
    if (!sessionId) {
      return jsonError("Missing session id", 401);
    }
    const { attemptId } = await context.params;
    let finalAnswers:
      | Array<{
          questionId: string;
          selectedKey: string | null;
          timeSpentSec?: number | null;
        }>
      | undefined;
    try {
      const text = await request.text();
      if (text.trim()) {
        const parsed = submitBodySchema.parse(JSON.parse(text));
        finalAnswers = parsed?.answers;
      }
    } catch {
      // ignore empty/malformed optional body
    }
    const result = await submitExamAttempt(attemptId, sessionId, finalAnswers);
    return jsonOk(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 400);
  }
}
