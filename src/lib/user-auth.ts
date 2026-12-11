import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

/** Separate from admin-auth.ts (`civil_admin_token`) */
export const USER_AUTH_COOKIE = "civil_user_auth";
export const USER_AUTH_MAX_AGE_SEC = 60 * 60 * 24 * 365; // 365 days

export const PIN_MAX_FAILED_ATTEMPTS = 5;
export const PIN_LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

export type UserAuthPayload = {
  userId: string;
  sessionId: string;
  iat: number;
  exp: number;
};

export function normalizeThaiPhone(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 10);
}

export function isValidThaiPhone(phone: string): boolean {
  return /^0\d{9}$/.test(phone);
}

export function normalizePin6(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 6);
}

export function isValidPin6(pin: string): boolean {
  return /^\d{6}$/.test(pin);
}

/** เก็บรหัส PIN เป็นตัวเลข 6 หลัก (0-9) ตรงๆ ตามความต้องการของผู้ใช้ */
export function normalizePinForStorage(pin: string): string {
  return normalizePin6(pin);
}

/** เทียบรหัส PIN ตัวเลข 6 หลักตรงๆ */
export function verifyPin(pin: string, storedPin: string): boolean {
  const input = normalizePin6(pin);
  const expected = normalizePin6(storedPin);
  if (!isValidPin6(input) || !isValidPin6(expected)) {
    return false;
  }
  try {
    return timingSafeEqual(Buffer.from(input), Buffer.from(expected));
  } catch {
    return false;
  }
}

function userAuthSecret(): string {
  const secret =
    process.env.USER_AUTH_SECRET?.trim() ||
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    process.env.DATABASE_URL?.trim();
  return secret || "civil-exam-user-auth-dev-secret";
}

function signPayloadB64(payloadB64: string): string {
  return createHmac("sha256", userAuthSecret())
    .update(`civil-exam-user-v1:${payloadB64}`)
    .digest("base64url");
}

export function issueUserAuthToken(params: {
  userId: string;
  sessionId: string;
}): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: UserAuthPayload = {
    userId: params.userId,
    sessionId: params.sessionId,
    iat: nowSec,
    exp: nowSec + USER_AUTH_MAX_AGE_SEC,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const sig = signPayloadB64(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifyUserAuthToken(
  token: string | null | undefined,
): UserAuthPayload | null {
  if (!token) {
    return null;
  }
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0 || dotIdx === token.length - 1) {
    return null;
  }
  const payloadB64 = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = signPayloadB64(payloadB64);

  if (sig.length !== expectedSig.length) {
    return null;
  }
  try {
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
      return null;
    }
    const decoded = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8"),
    ) as Partial<UserAuthPayload>;
    if (
      typeof decoded.userId !== "string" ||
      typeof decoded.sessionId !== "string" ||
      typeof decoded.exp !== "number"
    ) {
      return null;
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (decoded.exp <= nowSec) {
      return null;
    }
    return {
      userId: decoded.userId,
      sessionId: decoded.sessionId,
      iat: typeof decoded.iat === "number" ? decoded.iat : nowSec,
      exp: decoded.exp,
    };
  } catch {
    return null;
  }
}

export function readUserAuthFromRequest(
  request: Request,
): UserAuthPayload | null {
  const cookie = request.headers.get("cookie");
  if (!cookie) {
    return null;
  }
  const match = cookie.match(
    new RegExp(`(?:^|; )${USER_AUTH_COOKIE}=([^;]*)`),
  );
  if (!match?.[1]) {
    return null;
  }
  try {
    const token = decodeURIComponent(match[1]);
    return verifyUserAuthToken(token);
  } catch {
    return null;
  }
}

export function userAuthCookieHeader(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${USER_AUTH_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${USER_AUTH_MAX_AGE_SEC}${secure}`;
}

export function clearUserAuthCookieHeader(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${USER_AUTH_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}
