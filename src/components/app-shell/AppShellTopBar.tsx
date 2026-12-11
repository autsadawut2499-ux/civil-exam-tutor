"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

import { InstallAppCornerButton } from "@/components/app-shell/InstallAppCornerButton";
import { APP_DESKTOP_TOP_NAV } from "@/components/nav-config";
import { AUTH_CHANGED_EVENT } from "@/components/profile/AuthAccountPanel";
import { readLocalPreferences } from "@/lib/learner-preferences";
import { PROFILE_CHANGED_EVENT, readLocalProfile } from "@/lib/profile-local";

const BRAND = "ศูนย์รวมข้อสอบนายช่างโยธา";

function pageSubtitle(pathname: string): string {
  if (pathname === "/") {
    return "AI-Powered Civil Engineering Exam Prep";
  }
  if (pathname.startsWith("/profile")) {
    return "โปรไฟล์ของฉัน";
  }
  if (pathname.startsWith("/history")) {
    return "ประวัติการสอบ";
  }
  if (pathname.startsWith("/media")) {
    return "คลิปวิดีโอ";
  }
  if (pathname.startsWith("/calculator")) {
    return "เครื่องคิดเลข";
  }
  if (pathname.startsWith("/advisor")) {
    return "AI ที่ปรึกษา";
  }
  if (pathname === "/exam" || pathname.startsWith("/exam/")) {
    return "หน้าทำแบบทดสอบ";
  }
  if (pathname.startsWith("/generate")) {
    return "สร้างข้อสอบ";
  }
  if (pathname.startsWith("/review")) {
    return "ทวนข้อผิด";
  }
  if (pathname.startsWith("/admin")) {
    return "หน้าแอดมิน";
  }
  return "Exam Prep Hub";
}

function isNavActive(pathname: string, href: string, kind: string): boolean {
  if (kind === "exam") {
    return pathname === "/exam" || pathname.startsWith("/exam/");
  }
  if (href === "/") {
    return pathname === "/";
  }
  if (href.startsWith("/admin")) {
    return pathname.startsWith("/admin");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShellTopBar() {
  const pathname = usePathname();
  const subtitle = pageSubtitle(pathname);
  const [examHref, setExamHref] = useState("/exam");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadAuthAvatar() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok || cancelled) {
          return;
        }
        const data = (await res.json()) as {
          authenticated?: boolean;
          user?: { displayName?: string; photoDataUrl?: string | null } | null;
        };
        if (cancelled) {
          return;
        }
        if (data.authenticated && data.user) {
          setAvatarUrl(data.user.photoDataUrl || null);
          setDisplayName(data.user.displayName || null);
        } else {
          setAvatarUrl(null);
          setDisplayName(null);
        }
      } catch {
        /* ignore */
      }
    }

    function onAuthChanged(e: Event) {
      const detail = (
        e as CustomEvent<{
          user?: { displayName?: string; photoDataUrl?: string | null } | null;
        }>
      ).detail;
      if (detail?.user) {
        setAvatarUrl(detail.user.photoDataUrl || null);
        setDisplayName(detail.user.displayName || null);
      } else {
        setAvatarUrl(null);
        setDisplayName(null);
      }
    }

    function onProfileChanged() {
      const local = readLocalProfile();
      if (local.photoDataUrl) {
        setAvatarUrl(local.photoDataUrl);
      }
    }

    void loadAuthAvatar();
    window.addEventListener(AUTH_CHANGED_EVENT, onAuthChanged);
    window.addEventListener(PROFILE_CHANGED_EVENT, onProfileChanged);
    return () => {
      cancelled = true;
      window.removeEventListener(AUTH_CHANGED_EVENT, onAuthChanged);
      window.removeEventListener(PROFILE_CHANGED_EVENT, onProfileChanged);
    };
  }, []);

  useEffect(() => {
    function syncExamHref() {
      const attemptId = readLocalPreferences().inProgressAttemptId?.trim();
      const next = attemptId ? `/exam/${attemptId}` : "/exam";
      setExamHref((prev) => (prev === next ? prev : next));
    }
    syncExamHref();
    window.addEventListener("civil-exam-prefs-changed", syncExamHref);
    return () =>
      window.removeEventListener("civil-exam-prefs-changed", syncExamHref);
  }, [pathname]);

  const homeActive = pathname === "/";
  const mainNav = APP_DESKTOP_TOP_NAV.filter(
    (item) => item.href !== "/" && item.kind !== "profile",
  );
  const profileItem = APP_DESKTOP_TOP_NAV.find((item) => item.kind === "profile");
  const profileActive = profileItem
    ? isNavActive(pathname, profileItem.href, profileItem.kind)
    : false;

  return (
    <header className="app-shell-topbar" role="banner">
      <div className="app-shell-topbar-inner">
        <div className="app-shell-topbar-left">
          <Link
            href="/"
            prefetch
            className="app-shell-topbar-brand-link"
            aria-label="ไปหน้าแรก"
          >
            <Image
              src="/brand/logo-ai.jpg"
              alt=""
              width={40}
              height={40}
              className="app-shell-topbar-logo"
              priority
            />
            <div className="app-shell-topbar-text">
              <p className="app-shell-topbar-brand">{BRAND}</p>
              <p className="app-shell-topbar-sub">{subtitle}</p>
            </div>
          </Link>
          <Link
            href="/"
            prefetch
            className={`app-shell-topbar-home${homeActive ? " is-active" : ""}`}
          >
            หน้าแรก
          </Link>
        </div>

        <nav className="app-shell-topbar-nav" aria-label="เมนูเดสก์ท็อป">
          <ul className="app-shell-topbar-nav-list">
            {mainNav.map((item) => {
              const active = isNavActive(pathname, item.href, item.kind);
              const href = item.kind === "exam" ? examHref : item.href;
              return (
                <li key={`${item.kind}-${item.label}`}>
                  <Link
                    href={href}
                    prefetch
                    className={`app-shell-topbar-nav-link${
                      active ? " is-active" : ""
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="app-shell-topbar-trailing">
          {profileItem ? (
            <Link
              href={profileItem.href}
              prefetch
              className={`app-shell-topbar-profile${
                profileActive ? " is-active" : ""
              }`}
            >
              {avatarUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={avatarUrl}
                  alt={displayName || profileItem.label}
                  className="app-shell-topbar-avatar"
                />
              ) : null}
              <span>{displayName || profileItem.label}</span>
            </Link>
          ) : null}
          <InstallAppCornerButton />
        </div>
      </div>
    </header>
  );
}
