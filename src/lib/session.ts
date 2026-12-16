import "server-only";

import { SESSION_COOKIE, SESSION_HEADER } from "@/lib/session-constants";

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

/** Session ของผู้เรียนในเบราว์เซอร์นี้ ไม่ต้องลงชื่อเข้าใช้ */
export function readSessionId(request: Request): string | null {
  return readAnonymousSessionId(request);
}
