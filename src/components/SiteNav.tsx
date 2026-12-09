"use client";

import { usePathname } from "next/navigation";

import { AppShellTopBar } from "@/components/app-shell/AppShellTopBar";
import { AppTabBar } from "@/components/app-shell/AppTabBar";
import { MobileAppMenu } from "@/components/app-shell/MobileAppMenu";

/**
 * Single app chrome mount point:
 * - Top brand bar
 * - Hamburger (mobile extras)
 * - Bottom / side tab nav
 */
export function SiteNav() {
  const pathname = usePathname();

  if (pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <>
      <AppShellTopBar />
      <MobileAppMenu />
      <AppTabBar />
    </>
  );
}
