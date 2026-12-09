import { listSetsForSubject } from "@/modules/exam/service";
import { jsonError, jsonOk } from "@/lib/http";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const sets = await listSetsForSubject(slug);
    return jsonOk({ sets });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 500);
  }
}