import { z } from "zod";

import { findAdminProfileByPin } from "@/lib/admin-access";
import {
  adminCookieHeader,
  isAdminPasswordConfigured,
  issueAdminToken,
  verifyAdminPassword,
} from "@/lib/admin-auth";
import { jsonError } from "@/lib/http";
import {
  issueUserAuthToken,
  userAuthCookieHeader,
} from "@/lib/user-auth";

const bodySchema = z.object({
  password: z.string().min(1).max(200),
});

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());

    if (isAdminPasswordConfigured() && verifyAdminPassword(body.password)) {
      const token = issueAdminToken();
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
          "Set-Cookie": adminCookieHeader(token),
        },
      });
    }

    const adminProfile = await findAdminProfileByPin(body.password);
    if (adminProfile) {
      const userToken = issueUserAuthToken({
        userId: adminProfile.id,
        sessionId: adminProfile.sessionId,
        source: "civil_user_profiles",
      });
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
          "Set-Cookie": userAuthCookieHeader(userToken),
        },
      });
    }

    return jsonError("รหัส PIN ไม่ถูกต้อง", 401);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Login failed";
    return jsonError(message, 400);
  }
}
