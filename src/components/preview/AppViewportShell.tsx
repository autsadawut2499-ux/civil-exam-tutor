"use client";

import { useEffect, type ReactNode } from "react";

import {
  resolveViewportModeFromWidth,
  writeViewportMode,
} from "./viewport-mode";

/**
 * ซิงก์ data-viewport จากขนาดจอจริง — ไม่มีแถบ/กรอบจำลอง Mobile-Desktop
 */
export function AppViewportShell({ children }: { children: ReactNode }) {
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");

    function apply() {
      const mode = resolveViewportModeFromWidth(mq.matches);
      document.documentElement.dataset.viewport = mode;
      writeViewportMode(mode);
    }

    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  return <>{children}</>;
}
