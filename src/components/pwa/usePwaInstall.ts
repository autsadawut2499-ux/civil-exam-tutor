"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

declare global {
  interface Window {
    __pwaDeferredPrompt?: BeforeInstallPromptEvent | null;
  }
}

function getDeferredPrompt(): BeforeInstallPromptEvent | null {
  if (typeof window === "undefined") {
    return null;
  }
  return window.__pwaDeferredPrompt ?? null;
}

function detectStandalone(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: window-controls-overlay)").matches ||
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

function detectInAppBrowser(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return /Line\/|FBAN|FBAV|Instagram|MicroMessenger/i.test(
    window.navigator.userAgent,
  );
}

export function usePwaInstall() {
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);
  const [hasNativePrompt, setHasNativePrompt] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const promptingRef = useRef(false);

  useEffect(() => {
    const sync = () => {
      setIsInstalled(detectStandalone());
      setIsIos(detectIos());
      setIsInAppBrowser(detectInAppBrowser());
      setHasNativePrompt(getDeferredPrompt() !== null);
    };
    sync();

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      window.__pwaDeferredPrompt = event as BeforeInstallPromptEvent;
      setHasNativePrompt(true);
    };
    const onPromptReady = () => {
      setHasNativePrompt(getDeferredPrompt() !== null);
    };
    const onInstalled = () => {
      window.__pwaDeferredPrompt = null;
      promptingRef.current = false;
      setIsInstalled(true);
      setHasNativePrompt(false);
      setGuideOpen(false);
    };

    const mq = window.matchMedia("(display-mode: standalone)");
    mq.addEventListener?.("change", sync);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("pwa-prompt-ready", onPromptReady);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("pwa-installed", onInstalled);

    return () => {
      mq.removeEventListener?.("change", sync);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("pwa-prompt-ready", onPromptReady);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("pwa-installed", onInstalled);
    };
  }, []);

  const triggerInstall = useCallback(async () => {
    if (isInstalled || promptingRef.current) {
      return;
    }

    const promptEvent = getDeferredPrompt();
    if (promptEvent) {
      promptingRef.current = true;
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        window.__pwaDeferredPrompt = null;
        setHasNativePrompt(false);
        if (choice.outcome === "accepted") {
          setIsInstalled(true);
        }
      } catch {
        window.__pwaDeferredPrompt = null;
        setHasNativePrompt(false);
        setGuideOpen(true);
      } finally {
        promptingRef.current = false;
      }
      return;
    }

    setGuideOpen(true);
  }, [isInstalled]);

  return {
    isInstalled,
    isIos,
    isInAppBrowser,
    hasNativePrompt,
    guideOpen,
    setGuideOpen,
    triggerInstall,
  };
}
