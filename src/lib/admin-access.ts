import "server-only";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { civilUserProfiles } from "@/db/schema";
import {
  ADMIN_COOKIE,
  readAdminTokenFromRequest,
  verifyAdminToken,
} from "@/lib/admin-auth";
import {
  readUserAuthFromRequest,
  USER_AUTH_COOKIE,
  verifyPin,
  verifyUserAuthToken,
  type UserAuthPayload,
} from "@/lib/user-auth";

type CookieStoreLike = {
  get(name: string): { value: string } | undefined;
};

async function isAdminUserPayload(
  payload: UserAuthPayload | null,
): Promise<boolean> {
  if (!payload || payload.source !== "civil_user_profiles") {
    return false;
  }
  try {
    const db = getDb();
    const [row] = await db
      .select({ role: civilUserProfiles.role })
      .from(civilUserProfiles)
      .where(eq(civilUserProfiles.id, payload.userId))
      .limit(1);
    return row?.role === "admin";
  } catch {
    return false;
  }
}

export async function isRequestAdmin(request: Request): Promise<boolean> {
  if (verifyAdminToken(readAdminTokenFromRequest(request))) {
    return true;
  }
  return isAdminUserPayload(readUserAuthFromRequest(request));
}

export async function isServerCookiesAdmin(
  cookieStore: CookieStoreLike,
): Promise<boolean> {
  if (verifyAdminToken(cookieStore.get(ADMIN_COOKIE)?.value)) {
    return true;
  }
  const token = cookieStore.get(USER_AUTH_COOKIE)?.value;
  return isAdminUserPayload(verifyUserAuthToken(token));
}

export async function findAdminProfileByPin(
  pin: string,
): Promise<{ id: string; sessionId: string } | null> {
  try {
    const db = getDb();
    const admins = await db
      .select({
        id: civilUserProfiles.id,
        sessionId: civilUserProfiles.sessionId,
        pinHash: civilUserProfiles.pinHash,
      })
      .from(civilUserProfiles)
      .where(eq(civilUserProfiles.role, "admin"));

    for (const admin of admins) {
      if (verifyPin(pin, admin.pinHash)) {
        return { id: admin.id, sessionId: admin.sessionId };
      }
    }
    return null;
  } catch {
    return null;
  }
}
