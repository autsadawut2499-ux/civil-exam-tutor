import "server-only";

import { SESSION_COOKIE, SESSION_HEADER } from "@/lib/session-constants";
import { readUserAuthFromRequest } from "@/lib/user-auth";

export { SESSION_COOKIE, SESSION_HEADER };

/** อ่าน anonymous session จาก header/cookie โดยตรง (ไม่สน user auth cookie) */
export function readAnonymousSessionId(request: Request): string | null {
  const header = request.headers.get(SESSION_HEADER);
  if (header && header.length <= 64) {
    return header;
  }
  const cookie = request.headers.get("cookie");
  if (!cookie) {
    return null;
  }
  const match = cookie.match(
    new RegExp(`(?:^|; )${SESSION_COOKIE}=([^;]*)`),
  );
  if (!match?.[1]) {
    return null;
  }
  try {
    const value = decodeURIComponent(match[1]);
    if (value.length > 0 && value.length <= 64) {
      return value;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * หากล็อกอินด้วยโปรไฟล์แล้ว ใช้ canonical session ของโปรไฟล์นั้น
 * หากไม่ได้ล็อกอิน (โหมดแขก) ใช้ anonymous session แยกต่างหาก ไม่ปนกัน
 */
export function readSessionId(request: Request): string | null {
  const auth = readUserAuthFromRequest(request);
  if (auth?.sessionId) {
    return auth.sessionId;
  }
  return readAnonymousSessionId(request);
}
