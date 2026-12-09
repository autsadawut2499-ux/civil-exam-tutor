import { z } from "zod";

import { askAdvisor } from "@/modules/advisor/service";
import { mapAiError } from "@/lib/ai-timeout";
import { readSessionId } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/http";

export const maxDuration = 60;
export const runtime = "nodejs";

const contextSchema = z.object({
  pathname: z.string().optional(),
  departmentCode: z.string().optional(),
  departmentTitle: z.string().optional(),
  pageLabel: z.string().optional(),
  attemptId: z.string().optional(),
  examPhase: z.enum(["taking", "reviewing_result", "dashboard", "other"]).optional(),
  questionSummary: z.string().max(4000).optional(),
  topicTitle: z.string().max(500).optional(),
  lastScorePercent: z.number().min(0).max(100).optional(),
});

const bodySchema = z.object({
  message: z.string().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "model"]),
        text: z.string().max(4000),
      }),
    )
    .max(12)
    .optional(),
  context: contextSchema.optional(),
});

export async function POST(request: Request) {
  try {
    const sessionId = readSessionId(request);
    if (!sessionId) {
      return jsonError("Missing session id", 401);
    }
    const body = bodySchema.parse(await request.json());
    const result = await askAdvisor({
      message: body.message,
      history: body.history,
      context: body.context,
    });
    return jsonOk(result);
  } catch (error) {
    const mapped = mapAiError(error);
    return jsonError(mapped.message, 500);
  }
}