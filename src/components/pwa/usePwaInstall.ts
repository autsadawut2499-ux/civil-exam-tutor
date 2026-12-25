"use client";

import { useCallback, useEffect, useState } from "react";

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

/** เก็บ event ระดับโมดูลเผื่อเบราว์เซอร์ยิง beforeinstallprompt ก่อน component mount */
let cachedDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<() => void>();

function notifyPromptListeners() {
  for (const listener of promptListeners) {
    listener();
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    cachedDeferredPrompt = event as BeforeInstallPromptEvent;
    notifyPromptListeners();
  });
  window.addEventListener("appinstalled", () => {
    cachedDeferredPrompt = null;
    notifyPromptListeners();
  });
}

function detectStandalone(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

function detectIos(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const ua = window.navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua)) {
    return true;
  }
  return /Macintosh/.test(ua) && window.navigator.maxTouchPoints > 1;
}

export function usePwaInstall() {
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [hasNativePrompt, setHasNativePrompt] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    const sync = () => {
      setIsInstalled(detectStandalone());
      setIsIos(detectIos());
      setHasNativePrompt(cachedDeferredPrompt !== null);
    };
    sync();

    promptListeners.add(sync);
    const mq = window.matchMedia("(display-mode: standalone)");
    const onMqChange = () => sync();
    mq.addEventListener?.("change", onMqChange);
    const onInstalled = () => {
      cachedDeferredPrompt = null;
      setIsInstalled(true);
      setHasNativePrompt(false);
      setGuideOpen(false);
    };
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      promptListeners.delete(sync);
      mq.removeEventListener?.("change", onMqChange);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const triggerInstall = useCallback(async () => {
    if (isInstalled) {
      return;
    }
    if (cachedDeferredPrompt) {
      const promptEvent = cachedDeferredPrompt;
      cachedDeferredPrompt = null;
      setHasNativePrompt(false);
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice.outcome === "accepted") {
          setIsInstalled(true);
        }
      } catch {
        setGuideOpen(true);
      }
      return;
    }
    setGuideOpen(true);
  }, [isInstalled]);

  return {
    isInstalled,
    isIos,
    hasNativePrompt,
    guideOpen,
    setGuideOpen,
    triggerInstall,
  };
}
