"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

import { APP_DESKTOP_TOP_NAV } from "@/components/nav-config";
import {
  AUTH_STATE_CHANGED_EVENT,
  type PublicAuthUser,
} from "@/lib/auth-client";
import {
  APPLICATIONS_CHANGED_EVENT,
  getApplicationAlerts,
} from "@/lib/applications-utils";
import { readLocalPreferences } from "@/lib/learner-preferences";
import { DEFAULT_MOCK_USER } from "@/lib/mock-user";
import type { ExamApplication } from "@/types/application";
import {
  NAVBAR_COPY,
  NAVBAR_LOCALE_CHANGED_EVENT,
  type NavbarLocale,
  navbarBrand,
  navbarNavLabel,
  navbarSubtitleForPath,
  readNavbarLocale,
  writeNavbarLocale,
} from "@/lib/navbar-i18n";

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

function LanguageToggle({
  locale,
  onChange,
  ariaLabel,
}: {
  locale: NavbarLocale;
  onChange: (next: NavbarLocale) => void;
  ariaLabel: string;
}) {
  return (
    <div className="app-shell-lang-toggle" role="group" aria-label={ariaLabel}>
      <button
        type="button"
        className={`app-shell-lang-btn${locale === "th" ? " is-active" : ""}`}
        aria-pressed={locale === "th"}
        onClick={() => onChange("th")}
      >
        TH
      </button>
      <span className="app-shell-lang-sep" aria-hidden>
        |
      </span>
      <button
        type="button"
        className={`app-shell-lang-btn${locale === "en" ? " is-active" : ""}`}
        aria-pressed={locale === "en"}
        onClick={() => onChange("en")}
      >
        EN
      </button>
    </div>
  );
}

export function AppShellTopBar() {
  const pathname = usePathname();
  const [locale, setLocale] = useState<NavbarLocale>("th");
  const [examHref, setExamHref] = useState("/exam");
  const [alertCount, setAlertCount] = useState(0);
  const [authUser, setAuthUser] = useState<PublicAuthUser | null>(null);

  useEffect(() => {
    setLocale(readNavbarLocale());
    function onLocaleChanged(event: Event) {
      const detail = (event as CustomEvent<{ locale?: NavbarLocale }>).detail;
      if (detail?.locale === "th" || detail?.locale === "en") {
        setLocale(detail.locale);
      } else {
        setLocale(readNavbarLocale());
      }
    }
    window.addEventListener(NAVBAR_LOCALE_CHANGED_EVENT, onLocaleChanged);
    return () =>
      window.removeEventListener(NAVBAR_LOCALE_CHANGED_EVENT, onLocaleChanged);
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

  useEffect(() => {
    let cancelled = false;
    async function syncAlerts() {
      try {
        const res = await fetch("/api/applications", { cache: "no-store" });
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as { items?: ExamApplication[] };
        if (cancelled || !Array.isArray(data.items)) {
          return;
        }
        setAlertCount(getApplicationAlerts(data.items).length);
      } catch {
        /* ignore network errors in navbar badge */
      }
    }
    syncAlerts();
    window.addEventListener(APPLICATIONS_CHANGED_EVENT, syncAlerts);
    window.addEventListener(AUTH_STATE_CHANGED_EVENT, syncAlerts);
    return () => {
      cancelled = true;
      window.removeEventListener(APPLICATIONS_CHANGED_EVENT, syncAlerts);
      window.removeEventListener(AUTH_STATE_CHANGED_EVENT, syncAlerts);
    };
  }, [pathname]);

  useEffect(() => {
    let cancelled = false;
    async function syncAuth() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as { user?: PublicAuthUser | null };
        if (!cancelled) {
          setAuthUser(data.user ?? null);
        }
      } catch {
        /* ignore */
      }
    }
    syncAuth();
    window.addEventListener(AUTH_STATE_CHANGED_EVENT, syncAuth);
    return () => {
      cancelled = true;
      window.removeEventListener(AUTH_STATE_CHANGED_EVENT, syncAuth);
    };
  }, [pathname]);

  function changeLocale(next: NavbarLocale) {
    setLocale(next);
    writeNavbarLocale(next);
  }

  const copy = NAVBAR_COPY[locale] ?? NAVBAR_COPY.th;
  const brand = navbarBrand(locale);
  const subtitle = navbarSubtitleForPath(pathname, locale);
  const mainNav = APP_DESKTOP_TOP_NAV.filter((item) => item.kind !== "profile");
  const profileItem = APP_DESKTOP_TOP_NAV.find((item) => item.kind === "profile");
  const profileActive = profileItem
    ? isNavActive(pathname, profileItem.href, profileItem.kind)
    : false;

  return (
    <header className="app-shell-topbar" role="banner" data-navbar-locale={locale}>
      <div className="app-shell-topbar-inner">
        <div className="app-shell-topbar-left">
          <Link
            href="/"
            prefetch
            className="app-shell-topbar-brand-link"
            aria-label={copy.brandGoHome || "ไปหน้าแรก"}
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
              <p className="app-shell-topbar-brand">{brand}</p>
              <p className="app-shell-topbar-sub">{subtitle}</p>
            </div>
          </Link>
        </div>

        <nav className="app-shell-topbar-nav" aria-label={copy.navAria || "เมนูเดสก์ท็อป"}>
          <ul className="app-shell-topbar-nav-list">
            {mainNav.map((item) => {
              const active = isNavActive(pathname, item.href, item.kind);
              const href = item.kind === "exam" ? examHref : item.href;
              const label = navbarNavLabel(locale, item.navKey);
              return (
                <li key={item.navKey}>
                  <Link
                    href={href}
                    prefetch
                    className={`app-shell-topbar-nav-link${
                      active ? " is-active" : ""
                    }`}
                  >
                    <span>{label}</span>
                    {item.navKey === "applications" && alertCount > 0 ? (
                      <span
                        className="app-shell-nav-badge"
                        aria-label={`แจ้งเตือน ${alertCount} รายการ`}
                      >
                        {alertCount > 99 ? "99+" : alertCount}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="app-shell-topbar-trailing">
          <LanguageToggle
            locale={locale}
            onChange={changeLocale}
            ariaLabel={copy.langToggleAria || "สลับภาษา"}
          />
          {authUser ? (
            profileItem ? (
              <Link
                href={profileItem.href}
                prefetch
                className={`app-shell-topbar-profile${
                  profileActive ? " is-active" : ""
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={authUser.photoDataUrl || DEFAULT_MOCK_USER.photoUrl}
                  alt={authUser.displayName}
                  className="app-shell-topbar-avatar"
                />
                <span>{authUser.displayName}</span>
              </Link>
            ) : null
          ) : (
            <Link
              href="/profile?mode=login"
              prefetch
              className={`app-shell-login-btn${profileActive ? " is-active" : ""}`}
            >
              {locale === "en" ? "Log in" : "ล็อกอิน"}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
