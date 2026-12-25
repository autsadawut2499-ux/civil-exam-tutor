import { z } from "zod";

import {
  adminCookieHeader,
  isAdminPasswordConfigured,
  issueAdminToken,
  verifyAdminPassword,
} from "@/lib/admin-auth";
import { jsonError } from "@/lib/http";

const bodySchema = z.object({
  password: z.string().min(1).max(200),
});

export async function POST(request: Request) {
  try {
    if (!isAdminPasswordConfigured()) {
      return jsonError(
        "ยังไม่ได้ตั้ง ADMIN_PASSWORD ใน environment ของเซิร์ฟเวอร์",
        503,
      );
    }
    const body = bodySchema.parse(await request.json());
    if (!verifyAdminPassword(body.password)) {
      return jsonError("รหัส PIN ไม่ถูกต้อง", 401);
    }
    const token = issueAdminToken();
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "Set-Cookie": adminCookieHeader(token),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Login failed";
    return jsonError(message, 400);
  }
}