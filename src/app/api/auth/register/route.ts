import { jsonError, jsonOk } from "@/lib/http";
import { issueUserAuthToken, userAuthCookieHeader } from "@/lib/user-auth";
import { AuthError, registerUserProfile } from "@/modules/auth/service";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      displayName?: string;
      phone?: string;
      pin?: string;
      confirmPin?: string;
      address?: string | null;
      photoDataUrl?: string | null;
    } | null;

    if (!body) {
      return jsonError("ข้อมูลคำขอไม่ถูกต้อง", 400);
    }

    const result = await registerUserProfile({
      displayName: body.displayName ?? "",
      phone: body.phone ?? "",
      pin: body.pin ?? "",
      confirmPin: body.confirmPin ?? "",
      address: body.address ?? null,
      photoDataUrl: body.photoDataUrl ?? null,
    });

    const token = issueUserAuthToken({
      userId: result.user.id,
      sessionId: result.sessionId,
      source: result.source,
    });

    return jsonOk(
      { authenticated: true, user: result.user },
      {
        status: 201,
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
      error instanceof Error ? error.message : "ไม่สามารถสร้างโปรไฟล์ได้";
    return jsonError(message, 500);
  }
}
