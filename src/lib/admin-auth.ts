import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "civil_admin_token";

/**
 * อ่าน PIN/รหัสแอดมินจาก env เท่านั้น — ไม่มีค่าเริ่มต้นในโค้ด
 * ต้องตั้ง ADMIN_PASSWORD บนเซิร์ฟเวอร์ก่อนใช้งานหน้าแอดมิน
 */
export function getAdminPasswordFromEnv(): string | null {
  const fromEnv = process.env.ADMIN_PASSWORD?.trim();
  return fromEnv && fromEnv.length > 0 ? fromEnv : null;
}

export function isAdminPasswordConfigured(): boolean {
  return getAdminPasswordFromEnv() != null;
}

function expectedAdminPassword(): string {
  const fromEnv = getAdminPasswordFromEnv();
  if (!fromEnv) {
    // คืนค่าว่าง = login ผ่านไม่ได้จนกว่าจะตั้ง env
    return "";
  }
  return fromEnv;
}

function adminSecret(): string {
  const secret =
    process.env.ADMIN_SESSION_SECRET?.trim() || expectedAdminPassword();
  return secret || "admin-secret-not-configured";
}

function safeEqualString(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) {
    return false;
  }
  try {
    return timingSafeEqual(Buffer.from(a), Buffer.from(b));
  } catch {
    return false;
  }
}

export function issueAdminToken(): string {
  return createHmac("sha256", adminSecret())
    .update("civil-exam-admin-v1")
    .digest("hex");
}

export function verifyAdminPassword(password: string): boolean {
  if (!password) {
    return false;
  }
  const expected = expectedAdminPassword();
  if (!expected) {
    return false;
  }
  return safeEqualString(password, expected);
}

export function verifyAdminToken(token: string | undefined | null): boolean {
  if (!token || !isAdminPasswordConfigured()) {
    return false;
  }
  return safeEqualString(token, issueAdminToken());
}

export function readAdminTokenFromRequest(request: Request): string | null {
  const cookie = request.headers.get("cookie");
  if (!cookie) {
    return null;
  }
  const match = cookie.match(
    new RegExp(`(?:^|; )${ADMIN_COOKIE}=([^;]*)`),
  );
  if (!match?.[1]) {
    return null;
  }
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

export function adminCookieHeader(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const maxAge = 60 * 60 * 24 * 7;
  return `${ADMIN_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}
