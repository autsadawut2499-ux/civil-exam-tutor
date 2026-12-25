import {
  readAdminTokenFromRequest,
  verifyAdminToken,
} from "@/lib/admin-auth";
import { jsonError, jsonOk } from "@/lib/http";
import {
  deleteNewsPost,
  newsIdSchema,
  updateNewsPost,
  updateNewsPostSchema,
} from "@/modules/news/service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    if (!verifyAdminToken(readAdminTokenFromRequest(request))) {
      return jsonError("จำกัดสิทธิ์เฉพาะแอดมินในการแก้ไขข่าวสาร", 401);
    }
    const { id } = await context.params;
    const idCheck = newsIdSchema.safeParse(id);
    if (!idCheck.success) {
      return jsonError("รหัสข่าวสารไม่ถูกต้อง", 400);
    }
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return jsonError("ข้อมูลคำขอไม่ถูกต้อง", 400);
    }
    const parsed = updateNewsPostSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return jsonError(firstIssue?.message || "ข้อมูลข่าวสารไม่ถูกต้อง", 400);
    }
    const item = await updateNewsPost(idCheck.data, parsed.data);
    if (!item) {
      return jsonError("ไม่พบข่าวสารที่ต้องการแก้ไข", 404);
    }
    return jsonOk({ item });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "ไม่สามารถแก้ไขข่าวสารได้";
    return jsonError(message, 500);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    if (!verifyAdminToken(readAdminTokenFromRequest(request))) {
      return jsonError("จำกัดสิทธิ์เฉพาะแอดมินในการลบข่าวสาร", 401);
    }
    const { id } = await context.params;
    const idCheck = newsIdSchema.safeParse(id);
    if (!idCheck.success) {
      return jsonError("รหัสข่าวสารไม่ถูกต้อง", 400);
    }
    const deleted = await deleteNewsPost(idCheck.data);
    if (!deleted) {
      return jsonError("ไม่พบข่าวสารที่ต้องการลบ", 404);
    }
    return jsonOk({ deleted: true, id: idCheck.data });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "ไม่สามารถลบข่าวสารได้";
    return jsonError(message, 500);
  }
}
