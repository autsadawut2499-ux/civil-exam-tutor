import { isRequestAdmin } from "@/lib/admin-access";
import { jsonError, jsonOk } from "@/lib/http";
import {
  createCustomAgency,
  createCustomAgencySchema,
  listCustomAgencies,
} from "@/modules/custom-agencies/service";

export async function GET(request: Request) {
  try {
    const [items, isAdmin] = await Promise.all([
      listCustomAgencies(),
      isRequestAdmin(request),
    ]);
    return jsonOk(
      { items, isAdmin },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "ไม่สามารถโหลดรายการการ์ดหน่วยงานได้";
    return jsonError(message, 500);
  }
}

export async function POST(request: Request) {
  try {
    if (!(await isRequestAdmin(request))) {
      return jsonError("จำกัดสิทธิ์เฉพาะแอดมินในการสร้างการ์ดหน่วยงาน", 401);
    }
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return jsonError("ข้อมูลคำขอไม่ถูกต้อง", 400);
    }
    const parsed = createCustomAgencySchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "ข้อมูลการ์ดหน่วยงานไม่ถูกต้อง",
        400,
      );
    }
    const item = await createCustomAgency(parsed.data);
    return jsonOk({ item }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "ไม่สามารถสร้างการ์ดหน่วยงานได้";
    return jsonError(message, 500);
  }
}
