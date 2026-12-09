export const SESSION_HEADER = "x-exam-session-id";
export const SESSION_COOKIE = "civil_exam_session";

export function readSessionId(request: Request): string | null {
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