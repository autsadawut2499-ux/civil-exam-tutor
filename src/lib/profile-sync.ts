"use client";

import { sessionHeaders } from "@/lib/client-session";
import {
  EMPTY_PROFILE,
  isProfileComplete,
  normalizeProfile,
  readLocalProfile,
  writeLocalProfile,
  type LocalProfile,
} from "@/lib/profile-local";
import type {
  LearnerBootstrapResponse,
  LearnerPreferences,
} from "@/types/learner";

export function profileToPreferences(profile: LocalProfile): LearnerPreferences {
  const next = normalizeProfile(profile, { trim: true });
  return {
    profileName: next.name,
    profilePhone: next.phone,
    profilePhotoDataUrl: next.photoDataUrl,
    profileHouseNo: next.houseNo,
    profileVillage: next.village,
    profileSubdistrict: next.subdistrict,
    profileDistrict: next.district,
    profileProvince: next.province,
  };
}

export function preferencesToProfile(
  preferences: LearnerPreferences | null | undefined,
): LocalProfile {
  if (!preferences) {
    return { ...EMPTY_PROFILE };
  }
  return normalizeProfile(
    {
      name: preferences.profileName ?? "",
      phone: preferences.profilePhone ?? "",
      photoDataUrl: preferences.profilePhotoDataUrl ?? "",
      houseNo: preferences.profileHouseNo ?? "",
      village: preferences.profileVillage ?? "",
      subdistrict: preferences.profileSubdistrict ?? "",
      district: preferences.profileDistrict ?? "",
      province: preferences.profileProvince ?? "",
    },
    { trim: true },
  );
}

export async function saveProfileToDatabase(
  profile: LocalProfile,
): Promise<LocalProfile> {
  const normalized = writeLocalProfile(profile);
  const patch = profileToPreferences(normalized);
  const res = await fetch("/api/me", {
    method: "PATCH",
    headers: sessionHeaders(),
    body: JSON.stringify(patch),
  });

  if (res.status === 404) {
    const boot = await fetch("/api/me", {
      method: "POST",
      headers: sessionHeaders(),
      body: JSON.stringify({ preferences: patch }),
    });
    if (!boot.ok) {
      throw new Error("บันทึกโปรไฟล์ลงฐานข้อมูลไม่สำเร็จ");
    }
    const data = (await boot.json()) as LearnerBootstrapResponse;
    const fromDb = preferencesToProfile(data.preferences);
    return writeLocalProfile({
      ...fromDb,
      photoDataUrl: fromDb.photoDataUrl || normalized.photoDataUrl,
    });
  }

  if (!res.ok) {
    throw new Error("บันทึกโปรไฟล์ลงฐานข้อมูลไม่สำเร็จ");
  }

  const data = (await res.json()) as { preferences?: LearnerPreferences };
  const fromDb = preferencesToProfile(data.preferences);
  return writeLocalProfile({
    ...fromDb,
    photoDataUrl: fromDb.photoDataUrl || normalized.photoDataUrl,
  });
}

function mergeDbAndLocal(
  fromDb: LocalProfile,
  local: LocalProfile,
): LocalProfile {
  return normalizeProfile(
    {
      ...fromDb,
      photoDataUrl: fromDb.photoDataUrl || local.photoDataUrl,
      name: fromDb.name || local.name,
      phone: fromDb.phone || local.phone,
      houseNo: fromDb.houseNo || local.houseNo,
      village: fromDb.village || local.village,
      subdistrict: fromDb.subdistrict || local.subdistrict,
      district: fromDb.district || local.district,
      province: fromDb.province || local.province,
    },
    { trim: true },
  );
}

async function hydrateFromBootstrap(
  data: LearnerBootstrapResponse,
): Promise<LocalProfile> {
  const fromDb = preferencesToProfile(data.preferences);
  const local = readLocalProfile();
  const hasDbProfile =
    isProfileComplete(fromDb) ||
    Boolean(fromDb.name || fromDb.phone || fromDb.province);

  if (hasDbProfile) {
    return writeLocalProfile(mergeDbAndLocal(fromDb, local));
  }

  if (isProfileComplete(local) || local.name || local.phone) {
    try {
      return await saveProfileToDatabase(local);
    } catch {
      return local;
    }
  }

  return writeLocalProfile(fromDb);
}

export async function loadProfileFromDatabase(): Promise<LocalProfile | null> {
  const res = await fetch("/api/me", {
    method: "GET",
    headers: sessionHeaders(),
    cache: "no-store",
  });
  if (res.status === 401 || res.status === 404) {
    const boot = await fetch("/api/me", {
      method: "POST",
      headers: sessionHeaders(),
      body: JSON.stringify({}),
    });
    if (!boot.ok) {
      return null;
    }
    const data = (await boot.json()) as LearnerBootstrapResponse;
    return hydrateFromBootstrap(data);
  }
  if (!res.ok) {
    return null;
  }
  const data = (await res.json()) as LearnerBootstrapResponse;
  return hydrateFromBootstrap(data);
}
