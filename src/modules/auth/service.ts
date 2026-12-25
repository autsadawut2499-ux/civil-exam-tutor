import "server-only";

import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { civilUserProfiles } from "@/db/schema";
import type { PublicAuthUser } from "@/lib/auth-client";
import {
  hashPinForStorage,
  isValidPin6,
  isValidThaiPhone,
  normalizePin6,
  normalizeThaiPhone,
  PIN_LOCKOUT_MS,
  PIN_MAX_FAILED_ATTEMPTS,
  type UserAuthPayload,
  verifyPin,
} from "@/lib/user-auth";

export class AuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

let profilesTableEnsured = false;
let legacyUsersHasPinAuth: boolean | null = null;

async function ensureCivilUserProfilesTable() {
  if (profilesTableEnsured) {
    return;
  }
  const db = getDb();
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "civil_user_profiles" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "display_name" varchar(120) NOT NULL,
      "phone" varchar(10) NOT NULL,
      "pin_hash" varchar(255) NOT NULL,
      "address" text,
      "photo_data_url" text,
      "session_id" varchar(64) NOT NULL,
      "failed_pin_attempts" integer DEFAULT 0 NOT NULL,
      "locked_until" timestamp with time zone,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL
    )
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "civil_user_profiles_phone_unique"
      ON "civil_user_profiles" ("phone")
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "civil_user_profiles_session_id_unique"
      ON "civil_user_profiles" ("session_id")
  `);
  await db.execute(sql`
    ALTER TABLE "civil_user_profiles"
      ADD COLUMN IF NOT EXISTS "role" varchar(32) DEFAULT 'user' NOT NULL
  `);
  profilesTableEnsured = true;
}

/**
 * ตรวจสอบว่าตาราง `public.users` ในฐานข้อมูล Neon ปัจจุบันเป็นตาราง PIN เดิมของ civil-exam-tutor
 * (มีคอลัมน์ phone + pin_hash) หรือไม่ — เพื่อรองรับผู้ใช้เดิมล็อกอินด้วย PIN โดยไม่ชนตารางโปรเจกต์อื่น
 */
async function hasLegacyPinUsersTable(): Promise<boolean> {
  if (legacyUsersHasPinAuth !== null) {
    return legacyUsersHasPinAuth;
  }
  try {
    const db = getDb();
    const res = await db.execute(sql`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'users'
        AND column_name IN ('phone', 'pin_hash', 'session_id')
    `);
    const rows = Array.isArray(res.rows)
      ? (res.rows as Array<{ column_name?: string }>)
      : [];
    const cols = new Set(rows.map((r) => r.column_name));
    legacyUsersHasPinAuth = cols.has("phone") && cols.has("pin_hash");
  } catch {
    legacyUsersHasPinAuth = false;
  }
  return legacyUsersHasPinAuth;
}

function toPublicProfile(
  row: typeof civilUserProfiles.$inferSelect,
): PublicAuthUser {
  return {
    id: row.id,
    displayName: row.displayName,
    phone: row.phone,
    address: row.address ?? null,
    photoDataUrl: row.photoDataUrl ?? null,
    source: "civil_user_profiles",
    createdAt: row.createdAt.toISOString(),
  };
}

type LegacyUserRow = {
  id: string;
  display_name: string | null;
  phone: string | null;
  pin_hash: string | null;
  session_id: string | null;
  failed_pin_attempts: number | null;
  locked_until: string | Date | null;
  created_at: string | Date | null;
};

function toPublicLegacyUser(row: LegacyUserRow): PublicAuthUser {
  const createdAt =
    row.created_at instanceof Date
      ? row.created_at.toISOString()
      : typeof row.created_at === "string"
        ? row.created_at
        : new Date().toISOString();
  return {
    id: row.id,
    displayName: row.display_name?.trim() || "ผู้ใช้งาน",
    phone: row.phone ?? "",
    address: null,
    photoDataUrl: null,
    source: "legacy_users",
    createdAt,
  };
}

const SAFE_IMAGE_DATA_URL_RE =
  /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_PHOTO_DATA_URL_CHARS = 450_000;

function sanitizePhotoDataUrl(value: string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > MAX_PHOTO_DATA_URL_CHARS) {
    throw new AuthError(400, "ไฟล์รูปภาพมีขนาดใหญ่เกินไป กรุณาเลือกรูปที่เล็กลง");
  }
  if (!SAFE_IMAGE_DATA_URL_RE.test(trimmed)) {
    throw new AuthError(400, "รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WebP เท่านั้น");
  }
  return trimmed;
}

export async function registerUserProfile(input: {
  displayName: string;
  phone: string;
  pin: string;
  confirmPin: string;
  address?: string | null;
  photoDataUrl?: string | null;
}): Promise<{
  user: PublicAuthUser;
  sessionId: string;
  source: "civil_user_profiles";
}> {
  await ensureCivilUserProfilesTable();

  const displayName = input.displayName.trim();
  const phone = normalizeThaiPhone(input.phone);
  const pin = normalizePin6(input.pin);
  const confirmPin = normalizePin6(input.confirmPin);
  const address = input.address?.trim() ? input.address.trim().slice(0, 500) : null;
  const photoDataUrl = sanitizePhotoDataUrl(input.photoDataUrl);

  if (!displayName) {
    throw new AuthError(400, "กรุณากรอกชื่อโปรไฟล์");
  }
  if (displayName.length > 120) {
    throw new AuthError(400, "ชื่อโปรไฟล์ต้องไม่เกิน 120 ตัวอักษร");
  }
  if (!isValidThaiPhone(phone)) {
    throw new AuthError(400, "กรุณากรอกเบอร์โทรศัพท์ 10 หลัก (ขึ้นต้นด้วย 0)");
  }
  if (!isValidPin6(pin)) {
    throw new AuthError(400, "กรุณากรอกรหัส PIN ตัวเลข 6 หลัก");
  }
  if (pin !== confirmPin) {
    throw new AuthError(400, "รหัส PIN และยืนยัน PIN ไม่ตรงกัน");
  }

  const db = getDb();

  const [existing] = await db
    .select({ id: civilUserProfiles.id })
    .from(civilUserProfiles)
    .where(eq(civilUserProfiles.phone, phone))
    .limit(1);
  if (existing) {
    throw new AuthError(
      409,
      "เบอร์โทรนี้มีโปรไฟล์อยู่แล้ว กรุณาสลับไปที่แท็บล็อกอินด้วย PIN",
    );
  }

  if (await hasLegacyPinUsersTable()) {
    const legacyCheck = await db.execute(
      sql`SELECT id FROM "users" WHERE phone = ${phone} LIMIT 1`,
    );
    if (Array.isArray(legacyCheck.rows) && legacyCheck.rows.length > 0) {
      throw new AuthError(
        409,
        "เบอร์โทรนี้มีบัญชีเดิมอยู่ในระบบแล้ว กรุณาล็อกอินด้วยรหัส PIN เดิมของคุณ",
      );
    }
  }

  const canonicalSessionId = `user_${randomUUID().replace(/-/g, "")}`;
  const pinHash = hashPinForStorage(pin);

  const [inserted] = await db
    .insert(civilUserProfiles)
    .values({
      displayName,
      phone,
      pinHash,
      address,
      photoDataUrl,
      sessionId: canonicalSessionId,
    })
    .returning();

  return {
    user: toPublicProfile(inserted),
    sessionId: inserted.sessionId,
    source: "civil_user_profiles",
  };
}

export async function loginUserProfile(input: {
  phone: string;
  pin: string;
}): Promise<{
  user: PublicAuthUser;
  sessionId: string;
  source: "civil_user_profiles" | "legacy_users";
}> {
  await ensureCivilUserProfilesTable();

  const phone = normalizeThaiPhone(input.phone);
  const pin = normalizePin6(input.pin);

  if (!isValidThaiPhone(phone)) {
    throw new AuthError(400, "กรุณากรอกเบอร์โทรศัพท์ 10 หลัก (ขึ้นต้นด้วย 0)");
  }
  if (!isValidPin6(pin)) {
    throw new AuthError(400, "กรุณากรอกรหัส PIN ตัวเลข 6 หลัก");
  }

  const db = getDb();

  // 1. ค้นหาจากตารางโปรไฟล์ใหม่ `civil_user_profiles`
  const [profile] = await db
    .select()
    .from(civilUserProfiles)
    .where(eq(civilUserProfiles.phone, phone))
    .limit(1);

  if (profile) {
    const now = new Date();
    if (profile.lockedUntil && profile.lockedUntil > now) {
      const minutesLeft = Math.max(
        1,
        Math.ceil((profile.lockedUntil.getTime() - now.getTime()) / 60_000),
      );
      throw new AuthError(
        429,
        `ใส่รหัส PIN ผิดหลายครั้ง กรุณารออีก ${minutesLeft} นาที`,
      );
    }

    if (!verifyPin(pin, profile.pinHash)) {
      const nextAttempts = (profile.failedPinAttempts ?? 0) + 1;
      const shouldLock = nextAttempts >= PIN_MAX_FAILED_ATTEMPTS;
      await db
        .update(civilUserProfiles)
        .set({
          failedPinAttempts: shouldLock ? 0 : nextAttempts,
          lockedUntil: shouldLock ? new Date(Date.now() + PIN_LOCKOUT_MS) : null,
          updatedAt: now,
        })
        .where(eq(civilUserProfiles.id, profile.id));

      if (shouldLock) {
        throw new AuthError(
          429,
          "ใส่รหัส PIN ผิดครบ 5 ครั้ง ระบบล็อกชั่วคราว 15 นาที",
        );
      }
      throw new AuthError(
        401,
        `รหัส PIN ไม่ถูกต้อง (เหลือโอกาสอีก ${PIN_MAX_FAILED_ATTEMPTS - nextAttempts} ครั้ง)`,
      );
    }

    if (profile.failedPinAttempts > 0 || profile.lockedUntil) {
      await db
        .update(civilUserProfiles)
        .set({
          failedPinAttempts: 0,
          lockedUntil: null,
          updatedAt: now,
        })
        .where(eq(civilUserProfiles.id, profile.id));
    }

    return {
      user: toPublicProfile(profile),
      sessionId: profile.sessionId,
      source: "civil_user_profiles",
    };
  }

  // 2. Fallback: รองรับผู้ใช้เดิมในตาราง `users` ของระบบ PIN เก่า (ถ้ามีใน Neon DB นี้)
  if (await hasLegacyPinUsersTable()) {
    const legacyRes = await db.execute(sql`
      SELECT id, display_name, phone, pin_hash, session_id, failed_pin_attempts, locked_until, created_at
      FROM "users"
      WHERE phone = ${phone}
      LIMIT 1
    `);
    const legacyRow = Array.isArray(legacyRes.rows)
      ? (legacyRes.rows[0] as LegacyUserRow | undefined)
      : undefined;

    if (legacyRow && legacyRow.pin_hash) {
      const now = new Date();
      const lockedUntil = legacyRow.locked_until
        ? new Date(legacyRow.locked_until)
        : null;
      if (lockedUntil && lockedUntil > now) {
        const minutesLeft = Math.max(
          1,
          Math.ceil((lockedUntil.getTime() - now.getTime()) / 60_000),
        );
        throw new AuthError(
          429,
          `ใส่รหัส PIN ผิดหลายครั้ง กรุณารออีก ${minutesLeft} นาที`,
        );
      }

      if (!verifyPin(pin, legacyRow.pin_hash)) {
        const nextAttempts = (legacyRow.failed_pin_attempts ?? 0) + 1;
        const shouldLock = nextAttempts >= PIN_MAX_FAILED_ATTEMPTS;
        await db.execute(sql`
          UPDATE "users"
          SET failed_pin_attempts = ${shouldLock ? 0 : nextAttempts},
              locked_until = ${shouldLock ? new Date(Date.now() + PIN_LOCKOUT_MS) : null},
              updated_at = ${now}
          WHERE id = ${legacyRow.id}
        `);
        if (shouldLock) {
          throw new AuthError(
            429,
            "ใส่รหัส PIN ผิดครบ 5 ครั้ง ระบบล็อกชั่วคราว 15 นาที",
          );
        }
        throw new AuthError(
          401,
          `รหัส PIN ไม่ถูกต้อง (เหลือโอกาสอีก ${PIN_MAX_FAILED_ATTEMPTS - nextAttempts} ครั้ง)`,
        );
      }

      const sessionId =
        legacyRow.session_id?.trim() ||
        `user_${randomUUID().replace(/-/g, "")}`;
      await db.execute(sql`
        UPDATE "users"
        SET failed_pin_attempts = 0,
            locked_until = NULL,
            session_id = ${sessionId},
            updated_at = ${now}
        WHERE id = ${legacyRow.id}
      `);

      return {
        user: toPublicLegacyUser(legacyRow),
        sessionId,
        source: "legacy_users",
      };
    }
  }

  throw new AuthError(
    401,
    "ไม่พบเบอร์โทรนี้ในระบบ กรุณาตรวจสอบเบอร์โทรหรือสร้างโปรไฟล์ใหม่",
  );
}

export async function getAuthenticatedProfile(
  payload: UserAuthPayload,
): Promise<PublicAuthUser | null> {
  await ensureCivilUserProfilesTable();
  const db = getDb();

  if (payload.source === "legacy_users" && (await hasLegacyPinUsersTable())) {
    const legacyRes = await db.execute(sql`
      SELECT id, display_name, phone, pin_hash, session_id, failed_pin_attempts, locked_until, created_at
      FROM "users"
      WHERE id = ${payload.userId}
      LIMIT 1
    `);
    const row = Array.isArray(legacyRes.rows)
      ? (legacyRes.rows[0] as LegacyUserRow | undefined)
      : undefined;
    return row ? toPublicLegacyUser(row) : null;
  }

  const [profile] = await db
    .select()
    .from(civilUserProfiles)
    .where(eq(civilUserProfiles.id, payload.userId))
    .limit(1);

  return profile ? toPublicProfile(profile) : null;
}

export async function updateAuthenticatedProfile(
  payload: UserAuthPayload,
  input: {
    displayName?: string;
    address?: string | null;
    photoDataUrl?: string | null;
  },
): Promise<PublicAuthUser | null> {
  await ensureCivilUserProfilesTable();
  const db = getDb();

  let displayName: string | undefined;
  if (input.displayName !== undefined) {
    const trimmed = input.displayName.trim();
    if (!trimmed) {
      throw new AuthError(400, "กรุณากรอกชื่อโปรไฟล์");
    }
    if (trimmed.length > 120) {
      throw new AuthError(400, "ชื่อโปรไฟล์ต้องไม่เกิน 120 ตัวอักษร");
    }
    displayName = trimmed;
  }

  if (payload.source === "legacy_users" && (await hasLegacyPinUsersTable())) {
    if (displayName !== undefined) {
      await db.execute(sql`
        UPDATE "users"
        SET display_name = ${displayName},
            updated_at = ${new Date()}
        WHERE id = ${payload.userId}
      `);
    }
    return getAuthenticatedProfile(payload);
  }

  const updateValues: {
    displayName?: string;
    address?: string | null;
    photoDataUrl?: string | null;
    updatedAt: Date;
  } = {
    updatedAt: new Date(),
  };
  if (displayName !== undefined) {
    updateValues.displayName = displayName;
  }
  if (input.address !== undefined) {
    updateValues.address = input.address?.trim()
      ? input.address.trim().slice(0, 500)
      : null;
  }
  if (input.photoDataUrl !== undefined) {
    updateValues.photoDataUrl = sanitizePhotoDataUrl(input.photoDataUrl);
  }

  const [updated] = await db
    .update(civilUserProfiles)
    .set(updateValues)
    .where(eq(civilUserProfiles.id, payload.userId))
    .returning();

  return updated ? toPublicProfile(updated) : null;
}
