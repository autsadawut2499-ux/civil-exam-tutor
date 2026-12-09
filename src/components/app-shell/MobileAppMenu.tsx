"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
} from "react";

import { InstallAppMenuItem } from "@/components/app-shell/InstallAppCornerButton";
import { APP_HAMBURGER_NAV } from "@/components/nav-config";
import { readLocalPreferences } from "@/lib/learner-preferences";
import type { LearnerBootstrapResponse } from "@/types/learner";

type MenuLink = {
  href: string;
  label: string;
  hint: string;
};

function HamburgerIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      {open ? (
        <path
          d="M6 6l12 12M18 6L6 18"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M4 7h16M4 12h16M4 17h16"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function MobileAppMenu() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [examHref, setExamHref] = useState<string | null>(null);
  const panelId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function applyAttempt(attemptId?: string | null) {
      const id = attemptId?.trim();
      const next = id ? `/exam/${id}` : null;
      setExamHref((prev) => (prev === next ? prev : next));
    }
    function onReady(e: Event) {
      const boot = (e as CustomEvent<LearnerBootstrapResponse>).detail;
      applyAttempt(
        boot?.inProgressAttempt?.attemptId ??
          boot?.preferences?.inProgressAttemptId,
      );
    }
    function onPrefs() {
      applyAttempt(readLocalPreferences().inProgressAttemptId);
    }
    onPrefs();
    window.addEventListener("civil-exam-learner-ready", onReady);
    window.addEventListener("civil-exam-prefs-changed", onPrefs);
    return () => {
      window.removeEventListener("civil-exam-learner-ready", onReady);
      window.removeEventListener("civil-exam-prefs-changed", onPrefs);
    };
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) {
      return;
    }

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener("keydown", onKey);
    const previouslyFocused = document.activeElement as HTMLElement | null;
    panelRef.current?.querySelector<HTMLElement>("a,button")?.focus();

    return () => {
      document.removeEventListener("keydown", onKey);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    for (const item of APP_HAMBURGER_NAV) {
      router.prefetch(item.href);
    }
    if (examHref) {
      router.prefetch(examHref);
    }
  }, [router, examHref]);

  const links: MenuLink[] = [
    ...APP_HAMBURGER_NAV.map((item) => ({
      href: item.href,
      label: item.label,
      hint: item.hint,
    })),
  ];

  links.splice(1, 0, {
    href: "/exam",
    label: "ทำแบบทดสอบ",
    hint: "สร้างข้อสอบตามหน่วยงานที่เลือก",
  });

  if (examHref) {
    links.splice(2, 0, {
      href: examHref,
      label: "ทำข้อสอบต่อ",
      hint: "กลับไปทำข้อสอบที่ค้างไว้",
    });
  }

  /** ปิดเมนูทันที — ไม่ preventDefault เพื่อให้ Link นำทางแบบ native/prefetch */
  function onMenuNavigate(href: string, event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    setOpen(false);
    if (href === pathname) {
      event.preventDefault();
    }
  }

  return (
    <div className={`mobile-app-menu ${open ? "is-open" : ""}`}>
      <button
        ref={buttonRef}
        type="button"
        className={`mobile-app-menu-trigger ${open ? "is-open" : ""}`}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "ปิดเมนู" : "เปิดเมนู"}
        onClick={() => setOpen((v) => !v)}
      >
        <HamburgerIcon open={open} />
      </button>

      {open ? (
        <div className="mobile-app-menu-layer">
          <button
            type="button"
            className="mobile-app-menu-backdrop"
            aria-label="ปิดเมนู"
            onClick={() => setOpen(false)}
          />
          <div
            ref={panelRef}
            id={panelId}
            className="mobile-app-menu-panel"
            role="dialog"
            aria-modal="true"
            aria-label="เมนูนำทาง"
          >
            <p className="mobile-app-menu-brand">ศูนย์รวมข้อสอบนายช่างโยธา</p>
            <nav aria-label="เมนูมือถือ">
              <ul className="mobile-app-menu-list">
                {links.map((item) => {
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname === item.href ||
                        pathname.startsWith(`${item.href}/`);
                  return (
                    <li key={`${item.label}-${item.href}`}>
                      <Link
                        href={item.href}
                        prefetch
                        className={`mobile-app-menu-link ${active ? "is-active" : ""}`}
                        onClick={(event) => onMenuNavigate(item.href, event)}
                      >
                        <span className="mobile-app-menu-link-label">
                          {item.label}
                        </span>
                        <span className="mobile-app-menu-link-hint">
                          {item.hint}
                        </span>
                      </Link>
                    </li>
                  );
                })}
                <InstallAppMenuItem onDone={() => setOpen(false)} />
              </ul>
            </nav>
          </div>
        </div>
      ) : null}
    </div>
  );
}
