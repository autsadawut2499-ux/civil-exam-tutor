import { mapAiError } from "@/lib/ai-timeout";
import { generateAndStoreExamSet } from "@/modules/generation/service";
import { jsonError, jsonOk } from "@/lib/http";

export const maxDuration = 300;
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const result = await generateAndStoreExamSet(body);
    return jsonOk(result);
  } catch (error) {
    const mapped = mapAiError(error);
    return jsonError(mapped.message, 500);
  }
}
