import { listSubjectsWithCounts } from "@/modules/exam/service";
import { jsonError, jsonOk } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const track =
      new URL(request.url).searchParams.get("track") ?? "professional-civil";
    const subjects = await listSubjectsWithCounts(track);
    return jsonOk({ subjects });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 500);
  }
}