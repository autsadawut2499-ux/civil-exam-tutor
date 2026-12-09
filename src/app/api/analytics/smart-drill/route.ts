import { z } from "zod";

import { startSmartWeakSpotDrill } from "@/modules/analytics/service";
import { readSessionId } from "@/lib/session";
import { jsonError, jsonOk } from "@/lib/http";

const bodySchema = z.object({
  agencySlug: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const sessionId = readSessionId(request);
    if (!sessionId) {
      return jsonError("Missing session id", 401);
    }
    const body = bodySchema.parse(
      request.headers.get("content-type")?.includes("application/json")
        ? await request.json()
        : {},
    );
    const result = await startSmartWeakSpotDrill(sessionId, {
      agencySlug: body.agencySlug ?? null,
    });
    return jsonOk(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 500);
  }
}