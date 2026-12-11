import "server-only";

import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import {
  examAttempts,
  learnerProfiles,
  userQuestionAttempts,
  userQuestionMastery,
  users,
  wrongQuestionItems,
} from "@/db/schema";
import {
  isValidPin6,
  isValidThaiPhone,
  normalizePinForStorage,
  normalizeThaiPhone,
  PIN_LOCKOUT_MS,
  PIN_MAX_FAILED_ATTEMPTS,
  verifyPin,
} from "@/lib/user-auth";

export class AuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type PublicAuthUser = {
  id: string;
  displayName: string;
  phone: string;
  photoDataUrl: string | null;
  createdAt: string;
};

async function readProfilePhotoForSession(
  sessionId: string | null | undefined,
): Promise<string | null> {
  if (!sessionId) {
    return null;
  }
  const db = getDb();
  const [row] = await db
    .select({ preferences: learnerProfiles.preferences })
    .from(learnerProfiles)
    .where(eq(learnerProfiles.anonymousSessionId, sessionId))
    .limit(1);
  const raw = row?.preferences?.profilePhotoDataUrl;
  return typeof raw === "string" && raw.trim().length > 0 ? raw : null;
}

async function migrateAnonymousDataToUser(params: {
  oldAnonymousSessionId: string | null;
  canonicalSessionId: string;
  displayName: string;
  phone: string;
  photoDataUrl?: string;
}) {
  const {
    oldAnonymousSessionId,
    canonicalSessionId,
    displayName,
    phone,
    photoDataUrl,
  } = params;
  const db = getDb();

  let inheritedPrefs: Record<string, unknown> = {};

  if (
    oldAnonymousSessionId &&
    oldAnonymousSessionId !== canonicalSessionId
  ) {
    // 1. Read existing anonymous profile preferences before migrating
    const [oldProfile] = await db
      .select()
      .from(learnerProfiles)
      .where(eq(learnerProfiles.anonymousSessionId, oldAnonymousSessionId))
      .limit(1);
    if (oldProfile?.preferences && typeof oldProfile.preferences === "object") {
      inheritedPrefs = { ...oldProfile.preferences };
    }

    // 2. Migrate exam attempts (history + in-progress sets), question attempts, wrong items, mastery
    await Promise.all([
      db
        .update(examAttempts)
        .set({ anonymousSessionId: canonicalSessionId })
        .where(eq(examAttempts.anonymousSessionId, oldAnonymousSessionId)),
      db
        .update(userQuestionAttempts)
        .set({ anonymousSessionId: canonicalSessionId })
        .where(
          eq(userQuestionAttempts.anonymousSessionId, oldAnonymousSessionId),
        ),
      db
        .update(wrongQuestionItems)
        .set({ anonymousSessionId: canonicalSessionId })
        .where(
          eq(wrongQuestionItems.anonymousSessionId, oldAnonymousSessionId),
        ),
      db
        .update(userQuestionMastery)
        .set({ anonymousSessionId: canonicalSessionId })
        .where(
          eq(userQuestionMastery.anonymousSessionId, oldAnonymousSessionId),
        ),
    ]);
  }

  // 3. Upsert canonical learner_profiles row with displayName, phone & optional photo synced
  const mergedPrefs: Record<string, unknown> = {
    ...inheritedPrefs,
    profileName: displayName,
    profilePhone: phone,
    ...(photoDataUrl ? { profilePhotoDataUrl: photoDataUrl } : {}),
  };

  await db
    .insert(learnerProfiles)
    .values({
      anonymousSessionId: canonicalSessionId,
      userKey: canonicalSessionId.slice(0, 32),
      preferences: mergedPrefs,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: learnerProfiles.anonymousSessionId,
      set: {
        preferences: mergedPrefs,
        updatedAt: new Date(),
      },
    });
}

export async function registerUserAccount(input: {
  displayName: string;
  phone: string;
  pin: string;
  confirmPin: string;
  photoDataUrl?: string;
  anonymousSessionId: string | null;
}): Promise<{ user: PublicAuthUser; sessionId: string }> {
  const displayName = input.displayName.trim();
  const phone = normalizeThaiPhone(input.phone);
  const pin = input.pin.trim();
  const confirmPin = input.confirmPin.trim();

  if (!displayName) {
    throw new AuthError(400, "กรุณากรอกชื่อโปรไฟล์ / ชื่อที่แสดง");
  }
  if (displayName.length > 120) {
    throw new AuthError(400, "ชื่อโปรไฟล์ต้องไม่เกิน 120 ตัวอักษร");
  }
  if (!isValidThaiPhone(phone)) {
    throw new AuthError(
      400,
      "กรุณากรอกเบอร์โทรศัพท์ให้ครบ 10 หลัก (ตัวเลขเท่านั้นและขึ้นต้นด้วย 0)",
    );
  }
  if (!isValidPin6(pin)) {
    throw new AuthError(400, "กรุณากำหนดรหัส PIN เป็นตัวเลข 6 หลัก");
  }
  if (pin !== confirmPin) {
    throw new AuthError(400, "รหัส PIN ทั้ง 2 ช่องไม่ตรงกัน กรุณาตรวจสอบอีกครั้ง");
  }

  const db = getDb();
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.phone, phone))
    .limit(1);

  if (existing) {
    throw new AuthError(
      409,
      "เบอร์โทรศัพท์นี้มีบัญชีผู้ใช้งานอยู่แล้ว กรุณากดแท็บ \"ลงชื่อเข้าใช้\"",
    );
  }

  const id = randomUUID();
  const canonicalSessionId = `u_${id}`;
  const pinValue = normalizePinForStorage(pin);
  const now = new Date();

  const [created] = await db
    .insert(users)
    .values({
      id,
      phone,
      pinHash: pinValue,
      displayName,
      sessionId: canonicalSessionId,
      failedPinAttempts: 0,
      lockedUntil: null,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  const cleanPhoto =
    typeof input.photoDataUrl === "string" &&
    input.photoDataUrl.startsWith("data:image/")
      ? input.photoDataUrl
      : undefined;

  await migrateAnonymousDataToUser({
    oldAnonymousSessionId: input.anonymousSessionId,
    canonicalSessionId,
    displayName,
    phone,
    photoDataUrl: cleanPhoto,
  });

  const resolvedPhoto =
    cleanPhoto ?? (await readProfilePhotoForSession(canonicalSessionId));

  return {
    user: {
      id: created.id,
      displayName: created.displayName ?? displayName,
      phone: created.phone ?? phone,
      photoDataUrl: resolvedPhoto,
      createdAt: created.createdAt.toISOString(),
    },
    sessionId: canonicalSessionId,
  };
}

export async function loginUserAccount(input: {
  phone: string;
  pin: string;
}): Promise<{ user: PublicAuthUser; sessionId: string }> {
  const phone = normalizeThaiPhone(input.phone);
  const pin = input.pin.trim();

  if (!isValidThaiPhone(phone)) {
    throw new AuthError(
      400,
      "กรุณากรอกเบอร์โทรศัพท์ให้ครบ 10 หลัก (ขึ้นต้นด้วย 0)",
    );
  }
  if (!isValidPin6(pin)) {
    throw new AuthError(400, "กรุณากรอกรหัส PIN ตัวเลข 6 หลัก");
  }

  const db = getDb();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.phone, phone))
    .limit(1);

  if (!user || !user.pinHash) {
    throw new AuthError(401, "เบอร์โทรศัพท์หรือรหัส PIN ไม่ถูกต้อง");
  }

  const now = new Date();
  if (user.lockedUntil && user.lockedUntil > now) {
    const remainingMin = Math.max(
      1,
      Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 60_000),
    );
    throw new AuthError(
      429,
      `กรอกรหัส PIN ผิดหลายครั้งเกินกำหนด กรุณารออีก ${remainingMin} นาทีแล้วลองใหม่`,
    );
  }

  const ok = verifyPin(pin, user.pinHash);
  if (!ok) {
    const prevAttempts =
      user.lockedUntil && user.lockedUntil <= now ? 0 : user.failedPinAttempts;
    const nextAttempts = prevAttempts + 1;

    if (nextAttempts >= PIN_MAX_FAILED_ATTEMPTS) {
      const lockUntil = new Date(now.getTime() + PIN_LOCKOUT_MS);
      await db
        .update(users)
        .set({
          failedPinAttempts: nextAttempts,
          lockedUntil: lockUntil,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));
      throw new AuthError(
        429,
        "กรอกรหัส PIN ผิดครบ 5 ครั้ง ระบบล็อกชั่วคราว 15 นาทีเพื่อความปลอดภัย",
      );
    }

    await db
      .update(users)
      .set({
        failedPinAttempts: nextAttempts,
        lockedUntil: null,
        updatedAt: now,
      })
      .where(eq(users.id, user.id));

    const remaining = PIN_MAX_FAILED_ATTEMPTS - nextAttempts;
    throw new AuthError(
      401,
      `รหัส PIN ไม่ถูกต้อง (เหลือโอกาสลองอีก ${remaining} ครั้ง)`,
    );
  }

  const canonicalSessionId = user.sessionId || `u_${user.id}`;
  await db
    .update(users)
    .set({
      failedPinAttempts: 0,
      lockedUntil: null,
      sessionId: canonicalSessionId,
      updatedAt: now,
    })
    .where(eq(users.id, user.id));

  const photoDataUrl = await readProfilePhotoForSession(canonicalSessionId);

  return {
    user: {
      id: user.id,
      displayName: user.displayName ?? "ผู้ใช้งาน",
      phone: user.phone ?? phone,
      photoDataUrl,
      createdAt: user.createdAt.toISOString(),
    },
    sessionId: canonicalSessionId,
  };
}

export async function getAuthenticatedUserById(
  userId: string,
): Promise<PublicAuthUser | null> {
  const db = getDb();
  const [user] = await db
    .select({
      id: users.id,
      displayName: users.displayName,
      phone: users.phone,
      sessionId: users.sessionId,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user || !user.phone) {
    return null;
  }

  const photoDataUrl = await readProfilePhotoForSession(user.sessionId);

  return {
    id: user.id,
    displayName: user.displayName ?? "ผู้ใช้งาน",
    phone: user.phone,
    photoDataUrl,
    createdAt: user.createdAt.toISOString(),
  };
}
