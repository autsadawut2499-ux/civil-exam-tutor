"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type MouseEvent } from "react";

import { APP_TAB_NAV } from "@/components/nav-config";
import { AUTH_CHANGED_EVENT } from "@/components/profile/AuthAccountPanel";
import { PROFILE_CHANGED_EVENT, readLocalProfile } from "@/lib/profile-local";

function TabIcon({ name, active }: { name: string; active: boolean }) {
  const stroke = active ? "#ffffff" : "#0f172a";
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke,
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "advisor":
      return (
        <svg {...common}>
          <path d="M12 4l1.2 3.2L16.5 8.5l-3.2 1.1L12 12.7l-1.3-3.1L7.5 8.5l3.3-1.3L12 4z" />
          <path d="M18 13l.7 1.8L20.5 15.5l-1.8.6L18 18l-.7-1.9-1.8-.6 1.8-.7L18 13z" />
          <path d="M6.5 14l.6 1.5L8.5 16l-1.4.5-.6 1.5-.6-1.5-1.4-.5 1.4-.5.6-1.5z" />
        </svg>
      );
    case "history":
      return (
        <svg {...common}>
          <path d="M8 3h8v3H8z" />
          <path d="M7 6h10v15H7z" />
          <path d="M10 11h4M10 15h4" />
        </svg>
      );
    case "media":
      return (
        <svg {...common}>
          <rect x="3.5" y="6" width="17" height="12" rx="2" />
          <path d="M10 9.5v5l4.5-2.5L10 9.5z" fill={stroke} stroke="none" />
        </svg>
      );
    case "calculator":
      return (
        <svg {...common}>
          <rect x="5" y="3" width="14" height="18" rx="2" />
          <path d="M8 8h8M8 12h2M12 12h2M16 12h1M8 16h2M12 16h2M16 16h1" />
        </svg>
      );
    case "profile":
      return (
        <svg {...common}>
          <circle cx="12" cy="9" r="3.5" />
          <path d="M5.5 19.5c1.6-3 4-4.5 6.5-4.5s4.9 1.5 6.5 4.5" />
        </svg>
      );
    default:
      return null;
  }
}

export function AppTabBar() {
  const pathname = usePathname();
  const router = useRouter();
  const [optimisticPath, setOptimisticPath] = useState(pathname);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            authenticated?: boolean;
            user?: { photoDataUrl?: string | null } | null;
          } | null,
        ) => {
          if (!cancelled) {
            setAvatarUrl(
              data?.authenticated && data.user?.photoDataUrl
                ? data.user.photoDataUrl
                : null,
            );
          }
        },
      )
      .catch(() => {
        /* ignore */
      });

    function onAuthChanged(e: Event) {
      const detail = (
        e as CustomEvent<{ user?: { photoDataUrl?: string | null } | null }>
      ).detail;
      setAvatarUrl(detail?.user?.photoDataUrl || null);
    }

    function onProfileChanged() {
      const local = readLocalProfile();
      if (local.photoDataUrl) {
        setAvatarUrl(local.photoDataUrl);
      }
    }

    window.addEventListener(AUTH_CHANGED_EVENT, onAuthChanged);
    window.addEventListener(PROFILE_CHANGED_EVENT, onProfileChanged);
    return () => {
      cancelled = true;
      window.removeEventListener(AUTH_CHANGED_EVENT, onAuthChanged);
      window.removeEventListener(PROFILE_CHANGED_EVENT, onProfileChanged);
    };
  }, []);

  useEffect(() => {
    setOptimisticPath(pathname);
  }, [pathname]);

  useEffect(() => {
    for (const item of APP_TAB_NAV) {
      router.prefetch(item.href);
    }
  }, [router]);

  function isActive(href: string) {
    return (
      optimisticPath === href || optimisticPath.startsWith(`${href}/`)
    );
  }

  /** ไฮไลต์ทันที — ไม่ preventDefault เพื่อให้ Link นำทางแบบ native/prefetch */
  function onTabClick(href: string, event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    if (href === optimisticPath) {
      event.preventDefault();
      return;
    }
    setOptimisticPath(href);
  }

  return (
    <nav className="app-tab-bar" aria-label="เมนูหลัก">
      <ul className="app-tab-bar-list">
        {APP_TAB_NAV.map((item) => {
          const active = isActive(item.href);
          const isProfile = item.href === "/profile";
          return (
            <li
              key={item.href}
              className={`app-tab-bar-item ${isProfile ? "app-tab-bar-item-profile" : ""}`}
            >
              <Link
                href={item.href}
                prefetch
                className={`app-tab-bar-link ${active ? "app-tab-bar-link-active" : ""}`}
                onClick={(event) => onTabClick(item.href, event)}
              >
                <span className="app-tab-bar-icon">
                  {isProfile && avatarUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={avatarUrl}
                      alt="รูปโปรไฟล์"
                      className="app-tab-bar-avatar"
                    />
                  ) : (
                    <TabIcon name={item.icon} active={active} />
                  )}
                </span>
                <span className="app-tab-bar-label">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
