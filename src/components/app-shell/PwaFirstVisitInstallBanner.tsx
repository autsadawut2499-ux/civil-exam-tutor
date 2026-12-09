"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

import {
  markInstallAccepted,
  recordUserActivity,
} from "@/lib/user-activity-store";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone(): boolean {
  if (typeof window === "undefined") {
    return true;
  }
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function isMobileBrowser(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const narrow = window.matchMedia("(max-width: 767px)").matches;
  const mobileUa = /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent);
  return narrow || mobileUa;
}

let deferred: BeforeInstallPromptEvent | null = null;
let bipReady = false;
const bipListeners = new Set<() => void>();

function notifyBip() {
  for (const listener of bipListeners) {
    listener();
  }
}

function ensureBipListen() {
  if (bipReady || typeof window === "undefined") {
    return;
  }
  bipReady = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    notifyBip();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    markInstallAccepted();
    notifyBip();
  });
}

function subscribeBip(cb: () => void) {
  ensureBipListen();
  bipListeners.add(cb);
  return () => {
    bipListeners.delete(cb);
  };
}

function getDeferred() {
  ensureBipListen();
  return deferred;
}

export function PwaFirstVisitInstallBanner() {
  const pathname = usePathname();
  const bip = useSyncExternalStore(
    subscribeBip,
    getDeferred,
    () => null,
  );
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [manualHint, setManualHint] = useState(false);

  // แสดงแจ้งเตือนชวนติดตั้งทุกครั้งที่เข้าหรือเปลี่ยนหน้าบนมือถือ (เมื่อยังไม่ได้เปิดในโหมด standalone)
  useEffect(() => {
    ensureBipListen();
    if (isStandalone() || !isMobileBrowser()) {
      setOpen(false);
      return;
    }
    setManualHint(false);
    const timer = window.setTimeout(() => {
      if (isStandalone() || !isMobileBrowser()) {
        return;
      }
      setOpen(true);
      recordUserActivity("install_prompt_shown", `mobile:${pathname || "/"}`);
    }, 550);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  if (!open || isStandalone()) {
    return null;
  }

  const ios = isIos();

  async function onInstall() {
    if (busy) {
      return;
    }
    if (bip) {
      setBusy(true);
      try {
        await bip.prompt();
        const choice = await bip.userChoice;
        deferred = null;
        if (choice.outcome === "accepted") {
          markInstallAccepted();
          setOpen(false);
        } else {
          setOpen(false);
        }
      } finally {
        setBusy(false);
      }
      return;
    }
    setManualHint(true);
  }

  function onDismiss() {
    // ปิดเฉพาะหน้าปัจจุบัน — เมื่อเปลี่ยนหน้าจะแจ้งเตือนซ้ำอีกครั้ง
    setOpen(false);
  }

  return (
    <aside
      className="pwa-first-visit-banner"
      role="dialog"
      aria-label="ติดตั้งแอปลงเครื่อง"
    >
      <div className="pwa-first-visit-banner-inner">
        <div className="pwa-first-visit-banner-copy">
          <p className="pwa-first-visit-banner-title">
            ติดตั้งแอปไว้บนหน้าจอมือถือ
          </p>
          <p className="pwa-first-visit-banner-text">
            {ios
              ? 'เปิดใช้งานเต็มจอแบบแอป: กดปุ่มแชร์ (Share) > "เพิ่มไปยังหน้าจอหลัก"'
              : manualHint
                ? 'แตะเมนูเบราว์เซอร์ (⋮) แล้วเลือก "ติดตั้งแอป" หรือ "เพิ่มลงหน้าจอหลัก"'
                : "เพิ่มแอปติวสอบนายช่างโยธาลงหน้าจอหลัก ใช้งานเต็มจอและเปิดได้เร็วขึ้น"}
          </p>
        </div>
        <div className="pwa-first-visit-banner-actions">
          {!ios ? (
            <button
              type="button"
              className="pwa-first-visit-banner-install tap-target"
              disabled={busy}
              onClick={() => void onInstall()}
            >
              {busy
                ? "กำลังเปิด…"
                : bip
                  ? "ติดตั้งแอปทันที"
                  : manualHint
                    ? "ดูวิธีติดตั้งแล้ว"
                    : "ติดตั้งแอป"}
            </button>
          ) : null}
          <button
            type="button"
            className="pwa-first-visit-banner-dismiss tap-target"
            onClick={onDismiss}
          >
            ไว้ทีหลัง
          </button>
        </div>
      </div>
    </aside>
  );
}
