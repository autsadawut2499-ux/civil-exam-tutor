import { NextResponse } from "next/server";

import { jsonError } from "@/lib/http";
import {
  issueUserAuthToken,
  userAuthCookieHeader,
} from "@/lib/user-auth";
import { AuthError, loginUserAccount } from "@/modules/auth/service";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      phone?: unknown;
      pin?: unknown;
    };

    const { user, sessionId } = await loginUserAccount({
      phone: typeof body.phone === "string" ? body.phone : "",
      pin: typeof body.pin === "string" ? body.pin : "",
    });

    const token = issueUserAuthToken({ userId: user.id, sessionId });
    const response = NextResponse.json(
      { authenticated: true, user },
      { status: 200 },
    );
    response.headers.set("Set-Cookie", userAuthCookieHeader(token));
    response.headers.set("Cache-Control", "no-store, max-age=0");
    return response;
  } catch (error) {
    if (error instanceof AuthError) {
      return jsonError(error.message, error.status);
    }
    const message =
      error instanceof Error ? error.message : "ลงชื่อเข้าใช้ไม่สำเร็จ";
    return jsonError(message, 500);
  }
}
