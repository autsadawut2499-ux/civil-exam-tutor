import { isRequestAdmin } from "@/lib/admin-access";
import { jsonError, jsonOk } from "@/lib/http";
import {
  customAgencyIdSchema,
  deleteCustomAgency,
  updateCustomAgency,
  updateCustomAgencySchema,
} from "@/modules/custom-agencies/service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    if (!(await isRequestAdmin(request))) {
      return jsonError("จำกัดสิทธิ์เฉพาะแอดมินในการแก้ไขการ์ดหน่วยงาน", 401);
    }
    const { id } = await context.params;
    const idCheck = customAgencyIdSchema.safeParse(id);
    if (!idCheck.success) {
      return jsonError("รหัสหน่วยงานไม่ถูกต้อง", 400);
    }
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return jsonError("ข้อมูลคำขอไม่ถูกต้อง", 400);
    }
    const parsed = updateCustomAgencySchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "ข้อมูลการ์ดหน่วยงานไม่ถูกต้อง",
        400,
      );
    }
    const item = await updateCustomAgency(idCheck.data, parsed.data);
    if (!item) {
      return jsonError("ไม่พบการ์ดหน่วยงานที่ต้องการแก้ไข", 404);
    }
    return jsonOk({ item });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "ไม่สามารถแก้ไขการ์ดหน่วยงานได้";
    return jsonError(message, 500);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    if (!(await isRequestAdmin(request))) {
      return jsonError("จำกัดสิทธิ์เฉพาะแอดมินในการลบการ์ดหน่วยงาน", 401);
    }
    const { id } = await context.params;
    const idCheck = customAgencyIdSchema.safeParse(id);
    if (!idCheck.success) {
      return jsonError("รหัสหน่วยงานไม่ถูกต้อง", 400);
    }
    const deleted = await deleteCustomAgency(idCheck.data);
    if (!deleted) {
      return jsonError("ไม่พบการ์ดหน่วยงานที่ต้องการลบ", 404);
    }
    return jsonOk({ deleted: true, id: idCheck.data });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "ไม่สามารถลบการ์ดหน่วยงานได้";
    return jsonError(message, 500);
  }
}
