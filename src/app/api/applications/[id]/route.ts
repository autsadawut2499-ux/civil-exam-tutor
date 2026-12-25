import { jsonError, jsonOk } from "@/lib/http";
import { readUserAuthFromRequest } from "@/lib/user-auth";
import {
  deleteExamApplication,
  updateExamApplication,
  updateExamApplicationSchema,
  uuidParamSchema,
} from "@/modules/applications/service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = readUserAuthFromRequest(request);
    if (!auth) {
      return jsonError("กรุณาล็อกอินก่อนแก้ไขข้อมูลที่บันทึกไว้", 401);
    }
    const { id } = await context.params;
    const idCheck = uuidParamSchema.safeParse(id);
    if (!idCheck.success) {
      return jsonError("รหัสรายการไม่ถูกต้อง", 400);
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return jsonError("ข้อมูลคำขอไม่ถูกต้อง", 400);
    }
    const parsed = updateExamApplicationSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return jsonError(firstIssue?.message || "ข้อมูลไม่ถูกต้อง", 400);
    }

    const item = await updateExamApplication(
      auth.userId,
      idCheck.data,
      parsed.data,
    );
    if (!item) {
      return jsonError("ไม่พบรายการที่ต้องการแก้ไข", 404);
    }
    return jsonOk({ item });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "ไม่สามารถอัปเดตรายการได้";
    return jsonError(message, 500);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = readUserAuthFromRequest(request);
    if (!auth) {
      return jsonError("กรุณาล็อกอินก่อนลบข้อมูลที่บันทึกไว้", 401);
    }
    const { id } = await context.params;
    const idCheck = uuidParamSchema.safeParse(id);
    if (!idCheck.success) {
      return jsonError("รหัสรายการไม่ถูกต้อง", 400);
    }

    const deleted = await deleteExamApplication(auth.userId, idCheck.data);
    if (!deleted) {
      return jsonError("ไม่พบรายการที่ต้องการลบ", 404);
    }
    return jsonOk({ deleted: true, id: idCheck.data });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "ไม่สามารถลบรายการได้";
    return jsonError(message, 500);
  }
}
