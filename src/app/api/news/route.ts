import {
  readAdminTokenFromRequest,
  verifyAdminToken,
} from "@/lib/admin-auth";
import { jsonError, jsonOk } from "@/lib/http";
import { readUserAuthFromRequest } from "@/lib/user-auth";
import {
  createNewsPost,
  createNewsPostSchema,
  listNewsPosts,
} from "@/modules/news/service";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const limitParam = Number(url.searchParams.get("limit"));
    const limit =
      Number.isFinite(limitParam) && limitParam > 0
        ? Math.min(50, Math.floor(limitParam))
        : undefined;
    const isAdmin = verifyAdminToken(readAdminTokenFromRequest(request));
    const items = await listNewsPosts(limit);
    return jsonOk(
      { items, isAdmin },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "ไม่สามารถโหลดกระดานข่าวสารได้";
    return jsonError(message, 500);
  }
}

export async function POST(request: Request) {
  try {
    const adminToken = readAdminTokenFromRequest(request);
    if (!verifyAdminToken(adminToken)) {
      return jsonError(
        "จำกัดสิทธิ์เฉพาะแอดมิน กรุณาเข้าสู่ระบบแอดมินก่อนเพิ่มประกาศข่าว",
        401,
      );
    }
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return jsonError("ข้อมูลคำขอไม่ถูกต้อง", 400);
    }
    const parsed = createNewsPostSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return jsonError(firstIssue?.message || "ข้อมูลข่าวสารไม่ถูกต้อง", 400);
    }
    const auth = readUserAuthFromRequest(request);
    const item = await createNewsPost(parsed.data, auth?.userId ?? null);
    return jsonOk({ item }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "ไม่สามารถเพิ่มข่าวสารได้";
    return jsonError(message, 500);
  }
}
