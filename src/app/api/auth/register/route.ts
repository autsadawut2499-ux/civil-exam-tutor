import { NextResponse } from "next/server";

import { jsonError } from "@/lib/http";
import { readAnonymousSessionId } from "@/lib/session";
import {
  issueUserAuthToken,
  userAuthCookieHeader,
} from "@/lib/user-auth";
import { AuthError, registerUserAccount } from "@/modules/auth/service";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      displayName?: unknown;
      phone?: unknown;
      pin?: unknown;
      confirmPin?: unknown;
      photoDataUrl?: unknown;
    };

    const anonymousSessionId = readAnonymousSessionId(request);
    const { user, sessionId } = await registerUserAccount({
      displayName: typeof body.displayName === "string" ? body.displayName : "",
      phone: typeof body.phone === "string" ? body.phone : "",
      pin: typeof body.pin === "string" ? body.pin : "",
      confirmPin: typeof body.confirmPin === "string" ? body.confirmPin : "",
      photoDataUrl:
        typeof body.photoDataUrl === "string" ? body.photoDataUrl : undefined,
      anonymousSessionId,
    });

    const token = issueUserAuthToken({ userId: user.id, sessionId });
    const response = NextResponse.json(
      { authenticated: true, user },
      { status: 201 },
    );
    response.headers.set("Set-Cookie", userAuthCookieHeader(token));
    response.headers.set("Cache-Control", "no-store, max-age=0");
    return response;
  } catch (error) {
    if (error instanceof AuthError) {
      return jsonError(error.message, error.status);
    }
    const message =
      error instanceof Error ? error.message : "สร้างโปรไฟล์ไม่สำเร็จ";
    return jsonError(message, 500);
  }
}
