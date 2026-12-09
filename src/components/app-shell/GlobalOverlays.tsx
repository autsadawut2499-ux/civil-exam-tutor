"use client";

import { AdvisorDrawer } from "./AdvisorDrawer";
import { PwaFirstVisitInstallBanner } from "./PwaFirstVisitInstallBanner";

export function GlobalOverlays() {
  return (
    <>
      <PwaFirstVisitInstallBanner />
      <AdvisorDrawer />
    </>
  );
}
