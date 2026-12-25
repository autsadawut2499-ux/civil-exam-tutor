import { jsonError, jsonOk } from "@/lib/http";
import {
  createExamApplication,
  createExamApplicationSchema,
  listExamApplications,
} from "@/modules/applications/service";

export async function GET() {
  try {
    const items = await listExamApplications();
    return jsonOk(
      { items },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "ไม่สามารถโหลดรายการสมัครสอบได้";
    return jsonError(message, 500);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return jsonError("ข้อมูลคำขอไม่ถูกต้อง", 400);
    }
    const parsed = createExamApplicationSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return jsonError(firstIssue?.message || "ข้อมูลไม่ถูกต้อง", 400);
    }
    const item = await createExamApplication(parsed.data);
    return jsonOk({ item }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "ไม่สามารถบันทึกรายการได้";
    return jsonError(message, 500);
  }
}
