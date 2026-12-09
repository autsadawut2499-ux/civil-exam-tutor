"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type PwaInstallSnapshot = {
  visible: boolean;
  deferred: BeforeInstallPromptEvent | null;
};

const INSTALL_LABEL = "ติดตั้งลงเครื่อง";

const SERVER_SNAPSHOT: PwaInstallSnapshot = {
  visible: false,
  deferred: null,
};

function isIos(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function isStandalone(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installVisible = false;
let snapshot: PwaInstallSnapshot = SERVER_SNAPSHOT;
const listeners = new Set<() => void>();
let listening = false;

function syncSnapshot() {
  if (
    snapshot.visible === installVisible &&
    snapshot.deferred === deferredPrompt
  ) {
    return;
  }
  snapshot = { visible: installVisible, deferred: deferredPrompt };
  for (const listener of listeners) {
    listener();
  }
}

function ensurePwaInstallListening() {
  if (listening || typeof window === "undefined") {
    return;
  }
  listening = true;
  installVisible = !isStandalone();
  snapshot = { visible: installVisible, deferred: deferredPrompt };

  function onVisibilityChange() {
    installVisible = !isStandalone();
    syncSnapshot();
  }

  function onBip(e: Event) {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    installVisible = !isStandalone();
    syncSnapshot();
  }

  function onInstalled() {
    deferredPrompt = null;
    installVisible = false;
    syncSnapshot();
  }

  window
    .matchMedia("(display-mode: standalone)")
    .addEventListener("change", onVisibilityChange);
  window.addEventListener("beforeinstallprompt", onBip);
  window.addEventListener("appinstalled", onInstalled);
}

function subscribePwaInstall(onStoreChange: () => void) {
  ensurePwaInstallListening();
  listeners.add(onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
  };
}

function getPwaInstallSnapshot(): PwaInstallSnapshot {
  if (!listening && typeof window !== "undefined") {
    ensurePwaInstallListening();
  }
  return snapshot;
}

function getPwaInstallServerSnapshot(): PwaInstallSnapshot {
  return SERVER_SNAPSHOT;
}

function clearDeferredPrompt() {
  deferredPrompt = null;
  syncSnapshot();
}

function hideInstallPrompt() {
  deferredPrompt = null;
  installVisible = false;
  syncSnapshot();
}

function DownloadIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <path
        d="M12 3v12"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M7.5 11.5L12 16l4.5-4.5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 20h14"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

function InstallHint({ tipId }: { tipId: string }) {
  return (
    <div id={tipId} className="install-app-corner-tip" role="status">
      {isIos() ? (
        <p>
          บน iPhone/iPad: แตะ Share แล้วเลือก{" "}
          <strong>Add to Home Screen</strong>
        </p>
      ) : (
        <p>
          เบราว์เซอร์นี้ยังไม่พร้อมติดตั้งอัตโนมัติ
          ลองใช้เมนูของเบราว์เซอร์เพื่อติดตั้งแอป
        </p>
      )}
    </div>
  );
}

function usePwaInstallAction() {
  const store = useSyncExternalStore(
    subscribePwaInstall,
    getPwaInstallSnapshot,
    getPwaInstallServerSnapshot,
  );
  const [hintOpen, setHintOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onInstallClick() {
    if (busy || isStandalone()) {
      return;
    }

    if (store.deferred) {
      setBusy(true);
      try {
        await store.deferred.prompt();
        await store.deferred.userChoice;
        clearDeferredPrompt();
        setHintOpen(false);
        if (isStandalone()) {
          hideInstallPrompt();
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    setHintOpen((open) => !open);
  }

  return {
    visible: store.visible,
    hintOpen,
    setHintOpen,
    busy,
    onInstallClick,
  };
}

export function InstallAppCornerButton() {
  const { visible, hintOpen, setHintOpen, busy, onInstallClick } =
    usePwaInstallAction();
  const tipId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hintOpen) {
      return;
    }

    function onPointer(e: MouseEvent | TouchEvent) {
      const target = e.target as Node | null;
      if (rootRef.current && target && !rootRef.current.contains(target)) {
        setHintOpen(false);
      }
    }

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setHintOpen(false);
      }
    }

    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [hintOpen, setHintOpen]);

  if (!visible) {
    return null;
  }

  return (
    <div ref={rootRef} className="install-app-corner">
      <button
        type="button"
        className="install-app-corner-btn"
        aria-label={INSTALL_LABEL}
        aria-expanded={hintOpen}
        aria-controls={hintOpen ? tipId : undefined}
        disabled={busy}
        onClick={() => void onInstallClick()}
      >
        <DownloadIcon />
        <span className="install-app-corner-label">{INSTALL_LABEL}</span>
      </button>

      {hintOpen ? <InstallHint tipId={tipId} /> : null}
    </div>
  );
}

export function InstallAppMenuItem({
  onDone,
}: {
  onDone?: () => void;
}) {
  const { visible, hintOpen, setHintOpen, busy, onInstallClick } =
    usePwaInstallAction();
  const tipId = useId();

  if (!visible) {
    return null;
  }

  return (
    <li className="mobile-app-menu-install-item">
      <button
        type="button"
        className="mobile-app-menu-install-btn"
        aria-label={INSTALL_LABEL}
        aria-expanded={hintOpen}
        aria-controls={hintOpen ? tipId : undefined}
        disabled={busy}
        onClick={() => {
          void (async () => {
            const hadPrompt = getPwaInstallSnapshot().deferred != null;
            await onInstallClick();
            if (hadPrompt) {
              onDone?.();
            }
          })();
        }}
      >
        <span className="mobile-app-menu-install-btn-row">
          <DownloadIcon />
          <span className="mobile-app-menu-link-label">{INSTALL_LABEL}</span>
        </span>
        <span className="mobile-app-menu-link-hint">
          เพิ่มแอปไว้บนหน้าจออุปกรณ์นี้
        </span>
      </button>
      {hintOpen ? (
        <div className="mobile-app-menu-install-tip">
          <InstallHint tipId={tipId} />
          <button
            type="button"
            className="mobile-app-menu-install-tip-close"
            onClick={() => setHintOpen(false)}
          >
            ปิดคำแนะนำ
          </button>
        </div>
      ) : null}
    </li>
  );
}
