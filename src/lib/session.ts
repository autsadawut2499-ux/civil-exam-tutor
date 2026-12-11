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
 * อ่าน session หลักของผู้เรียน:
 * - ถ้าลงชื่อเข้าใช้ด้วยบัญชีแล้ว (HttpOnly cookie `civil_user_auth` ถูกต้อง) ใช้ canonical `sessionId` ของบัญชีนั้นทันที
 *   เพื่อให้ประวัติสอบ ชุดทำค้าง และข้อผิดซิงก์ตรงกันข้ามอุปกรณ์ (คอม / มือถือ / PWA)
 * - ถ้ายังไม่ได้ลงชื่อเข้าใช้ ใช้ anonymous session เดิมของเบราว์เซอร์
 */
export function readSessionId(request: Request): string | null {
  const auth = readUserAuthFromRequest(request);
  if (auth?.sessionId) {
    return auth.sessionId;
  }
  return readAnonymousSessionId(request);
}
