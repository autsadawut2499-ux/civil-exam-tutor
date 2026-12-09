/**
 * บันทึกกิจกรรม/ประวัติการใช้งานฝั่งเครื่อง (LocalStorage)
 * ใช้คู่กับ session + /api/me + exam history บนเซิร์ฟเวอร์ที่มีอยู่แล้ว
 */

export const USER_ACTIVITY_STORAGE_KEY = "civil-exam-user-activity-v1";
export const INSTALL_BANNER_DISMISSED_KEY = "civil-exam-install-banner-dismissed";
export const FIRST_SEEN_AT_KEY = "civil-exam-first-seen-at";

export type UserActivityKind =
  | "app_open"
  | "agency_select"
  | "exam_create"
  | "exam_resume"
  | "exam_submit"
  | "result_view"
  | "history_view"
  | "install_prompt_shown"
  | "install_accepted"
  | "install_dismissed";

export type UserActivityEntry = {
  id: string;
  kind: UserActivityKind;
  at: string;
  detail?: string;
};

export type UserActivityStore = {
  version: 1;
  firstSeenAt: string;
  lastSeenAt: string;
  openCount: number;
  entries: UserActivityEntry[];
};

const MAX_ENTRIES = 80;

function nowIso() {
  return new Date().toISOString();
}

function emptyStore(): UserActivityStore {
  const at = nowIso();
  return {
    version: 1,
    firstSeenAt: at,
    lastSeenAt: at,
    openCount: 0,
    entries: [],
  };
}

export function readUserActivityStore(): UserActivityStore {
  if (typeof window === "undefined") {
    return emptyStore();
  }
  try {
    const raw = localStorage.getItem(USER_ACTIVITY_STORAGE_KEY);
    if (!raw) {
      return emptyStore();
    }
    const parsed = JSON.parse(raw) as Partial<UserActivityStore>;
    return {
      version: 1,
      firstSeenAt: parsed.firstSeenAt || nowIso(),
      lastSeenAt: parsed.lastSeenAt || nowIso(),
      openCount: typeof parsed.openCount === "number" ? parsed.openCount : 0,
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
    };
  } catch {
    return emptyStore();
  }
}

function writeUserActivityStore(store: UserActivityStore) {
  localStorage.setItem(USER_ACTIVITY_STORAGE_KEY, JSON.stringify(store));
  window.dispatchEvent(
    new CustomEvent("civil-exam-user-activity-changed", { detail: store }),
  );
}

export function recordUserActivity(
  kind: UserActivityKind,
  detail?: string,
): UserActivityStore {
  if (typeof window === "undefined") {
    return emptyStore();
  }
  const store = readUserActivityStore();
  const at = nowIso();
  if (!localStorage.getItem(FIRST_SEEN_AT_KEY)) {
    localStorage.setItem(FIRST_SEEN_AT_KEY, store.firstSeenAt || at);
  }
  const entry: UserActivityEntry = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    kind,
    at,
    detail,
  };
  const next: UserActivityStore = {
    ...store,
    firstSeenAt: store.firstSeenAt || at,
    lastSeenAt: at,
    openCount: kind === "app_open" ? store.openCount + 1 : store.openCount,
    entries: [entry, ...store.entries].slice(0, MAX_ENTRIES),
  };
  writeUserActivityStore(next);
  return next;
}

export function isFirstVisitSession(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const store = readUserActivityStore();
  return store.openCount <= 1;
}

export function hasDismissedInstallBanner(): boolean {
  if (typeof window === "undefined") {
    return true;
  }
  return localStorage.getItem(INSTALL_BANNER_DISMISSED_KEY) === "1";
}

export function dismissInstallBanner() {
  if (typeof window === "undefined") {
    return;
  }
  localStorage.setItem(INSTALL_BANNER_DISMISSED_KEY, "1");
  recordUserActivity("install_dismissed");
}

export function markInstallAccepted() {
  if (typeof window === "undefined") {
    return;
  }
  localStorage.setItem(INSTALL_BANNER_DISMISSED_KEY, "1");
  recordUserActivity("install_accepted");
}

/** เรียกครั้งเดียวตอนเปิดแอป — เตรียม store + นับ open */
export function ensureUserActivityReady(): UserActivityStore {
  if (typeof window === "undefined") {
    return emptyStore();
  }
  const existing = localStorage.getItem(USER_ACTIVITY_STORAGE_KEY);
  if (!existing) {
    const fresh = emptyStore();
    fresh.openCount = 1;
    fresh.entries = [
      {
        id: `boot-${Date.now().toString(36)}`,
        kind: "app_open",
        at: fresh.firstSeenAt,
        detail: "first_open",
      },
    ];
    writeUserActivityStore(fresh);
    localStorage.setItem(FIRST_SEEN_AT_KEY, fresh.firstSeenAt);
    return fresh;
  }
  return recordUserActivity("app_open");
}
