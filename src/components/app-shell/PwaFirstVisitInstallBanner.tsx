"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import {
  dismissInstallBanner,
  hasDismissedInstallBanner,
  isFirstVisitSession,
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
  const bip = useSyncExternalStore(
    subscribeBip,
    getDeferred,
    () => null,
  );
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    ensureBipListen();
    if (isStandalone() || hasDismissedInstallBanner()) {
      return;
    }
    // แสดงเมื่อเป็นครั้งแรก หรือยังไม่เคยปิดแบนเนอร์ — หน่วงสั้นๆ ให้ UI พร้อม
    const timer = window.setTimeout(() => {
      if (isStandalone() || hasDismissedInstallBanner()) {
        return;
      }
      setOpen(true);
      recordUserActivity(
        "install_prompt_shown",
        isFirstVisitSession() ? "first_visit" : "return_undismissed",
      );
    }, 900);
    return () => window.clearTimeout(timer);
  }, []);

  if (!open || isStandalone()) {
    return null;
  }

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
          dismissInstallBanner();
          setOpen(false);
        }
      } finally {
        setBusy(false);
      }
      return;
    }
    // iOS / เบราว์เซอร์ไม่มี BIP — เก็บสถานะแล้วแสดงคำใบ้ในแบนเนอร์
    dismissInstallBanner();
    setOpen(false);
  }

  function onDismiss() {
    dismissInstallBanner();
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
          <p className="pwa-first-visit-banner-title">ติดตั้งแอปลงเครื่อง</p>
          <p className="pwa-first-visit-banner-text">
            {isIos()
              ? "บน iPhone/iPad: แตะ Share แล้วเลือก Add to Home Screen เพื่อเปิดใช้งานแบบแอป"
              : "เพิ่มศูนย์รวมข้อสอบนายช่างโยธาไว้บนหน้าจอ ใช้งานเร็วขึ้นทั้งมือถือและคอมพิวเตอร์"}
          </p>
        </div>
        <div className="pwa-first-visit-banner-actions">
          {!isIos() ? (
            <button
              type="button"
              className="pwa-first-visit-banner-install tap-target"
              disabled={busy}
              onClick={() => void onInstall()}
            >
              {busy ? "กำลังเปิด…" : "ติดตั้งเลย"}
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
