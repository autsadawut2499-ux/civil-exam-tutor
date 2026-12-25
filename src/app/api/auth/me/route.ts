import { jsonError, jsonOk } from "@/lib/http";
import {
  clearUserAuthCookieHeader,
  readUserAuthFromRequest,
} from "@/lib/user-auth";
import {
  AuthError,
  getAuthenticatedProfile,
  updateAuthenticatedProfile,
} from "@/modules/auth/service";

export async function GET(request: Request) {
  try {
    const auth = readUserAuthFromRequest(request);
    if (!auth) {
      return jsonOk(
        { authenticated: false, user: null },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const user = await getAuthenticatedProfile(auth);
    if (!user) {
      return jsonOk(
        { authenticated: false, user: null },
        {
          headers: {
            "Cache-Control": "no-store",
            "Set-Cookie": clearUserAuthCookieHeader(),
          },
        },
      );
    }
    return jsonOk(
      { authenticated: true, user },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "ไม่สามารถตรวจสอบโปรไฟล์ได้";
    return jsonError(message, 500);
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = readUserAuthFromRequest(request);
    if (!auth) {
      return jsonError("กรุณาล็อกอินก่อนแก้ไขโปรไฟล์", 401);
    }
    const body = (await request.json().catch(() => null)) as {
      displayName?: string;
      address?: string | null;
      photoDataUrl?: string | null;
    } | null;
    if (
      !body ||
      (body.displayName === undefined &&
        body.address === undefined &&
        body.photoDataUrl === undefined)
    ) {
      return jsonError("ข้อมูลไม่ถูกต้อง", 400);
    }
    const user = await updateAuthenticatedProfile(auth, {
      displayName: body.displayName,
      address: body.address,
      photoDataUrl: body.photoDataUrl,
    });
    if (!user) {
      return jsonError("ไม่พบบัญชีโปรไฟล์", 404);
    }
    return jsonOk({ authenticated: true, user });
  } catch (error) {
    if (error instanceof AuthError) {
      return jsonError(error.message, error.status);
    }
    const message =
      error instanceof Error ? error.message : "ไม่สามารถบันทึกโปรไฟล์ได้";
    return jsonError(message, 500);
  }
}
