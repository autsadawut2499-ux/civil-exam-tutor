import { jsonError, jsonOk } from "@/lib/http";
import { issueUserAuthToken, userAuthCookieHeader } from "@/lib/user-auth";
import { AuthError, loginUserProfile } from "@/modules/auth/service";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      phone?: string;
      pin?: string;
    } | null;

    if (!body) {
      return jsonError("ข้อมูลคำขอไม่ถูกต้อง", 400);
    }

    const result = await loginUserProfile({
      phone: body.phone ?? "",
      pin: body.pin ?? "",
    });

    const token = issueUserAuthToken({
      userId: result.user.id,
      sessionId: result.sessionId,
      source: result.source,
    });

    return jsonOk(
      { authenticated: true, user: result.user },
      {
        headers: {
          "Set-Cookie": userAuthCookieHeader(token),
        },
      },
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return jsonError(error.message, error.status);
    }
    const message =
      error instanceof Error ? error.message : "ไม่สามารถเข้าสู่ระบบได้";
    return jsonError(message, 500);
  }
}
