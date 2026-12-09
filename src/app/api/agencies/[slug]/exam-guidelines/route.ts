import {
  getAgencyExamGuidelineStatus,
  upsertAgencyExamGuideline,
} from "@/modules/exam-guidelines/service";
import { jsonError, jsonOk } from "@/lib/http";

type RouteContext = { params: Promise<{ slug: string }> };

/** สถานะแนวทางออกข้อสอบของกรม (แยกกรม — ไม่ปนข้อมูล) */
export async function GET(_request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const status = await getAgencyExamGuidelineStatus(slug);
    return jsonOk(status);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 404);
  }
}

/** รับ/อัปเดตแนวทางของกรมนี้เท่านั้น (draft หรือ publish) */
export async function POST(request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const body = await request.json();
    const status = await upsertAgencyExamGuideline(slug, body);
    return jsonOk(status);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    return jsonError(message, 400);
  }
}

export async function PUT(request: Request, context: RouteContext) {
  return POST(request, context);
}