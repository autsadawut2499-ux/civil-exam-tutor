import type { LearnerPreferences } from "@/types/learner";

export const PREFS_STORAGE_KEY = "civil-exam-preferences";
export const USER_KEY_STORAGE = "civil-exam-user-key";

export function readLocalPreferences(): LearnerPreferences {
  if (typeof window === "undefined") {
    return {};
  }
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    return JSON.parse(raw) as LearnerPreferences;
  } catch {
    return {};
  }
}

export function writeLocalPreferences(partial: LearnerPreferences) {
  if (typeof window === "undefined") {
    return;
  }
  const current = readLocalPreferences();
  const merged = { ...current, ...partial };
  // ไม่ยิง event ซ้ำถ้าค่าไม่เปลี่ยน — กัน cascade re-render ทั้งแอป
  if (JSON.stringify(merged) === JSON.stringify(current)) {
    return current;
  }
  localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(merged));
  window.dispatchEvent(new CustomEvent("civil-exam-prefs-changed", { detail: merged }));
  return merged;
}

export function getOrCreateUserKey(): string {
  if (typeof window === "undefined") {
    return "";
  }
  const existing = localStorage.getItem(USER_KEY_STORAGE);
  if (existing) {
    return existing;
  }
  const key = crypto.randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase();
  localStorage.setItem(USER_KEY_STORAGE, key);
  return key;
}

export function mergePreferences(
  server: LearnerPreferences,
  local: LearnerPreferences,
): LearnerPreferences {
  return { ...server, ...local };
}