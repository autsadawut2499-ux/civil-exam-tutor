"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AppFooter() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <footer className="app-shell-footer">
      <div className="app-shell-footer-inner">
        <p className="app-shell-footer-credit">Created by Dechasawat Group</p>
        <Link href="/admin/login" className="app-shell-footer-admin" prefetch>
          หน้าแอดมิน
        </Link>
      </div>
    </footer>
  );
}
