export type ViewportMode = "mobile" | "desktop";

const STORAGE_KEY = "civil-exam-viewport-mode";

export function resolveViewportModeFromWidth(isDesktop: boolean): ViewportMode {
  return isDesktop ? "desktop" : "mobile";
}

/** อ่านโหมดจากขนาดจอจริง (ไม่ใช้ค่า preview เก่า) */
export function readViewportMode(): ViewportMode {
  if (typeof window === "undefined") {
    return "mobile";
  }
  return resolveViewportModeFromWidth(window.matchMedia("(min-width: 768px)").matches);
}

export function writeViewportMode(mode: ViewportMode): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    sessionStorage.setItem(STORAGE_KEY, mode);
  } catch {
    /* ignore quota / private mode */
  }
}
