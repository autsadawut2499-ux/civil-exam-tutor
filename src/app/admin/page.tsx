import { Suspense } from "react";

import { buildPageMetadata } from "@/lib/seo/metadata";

import { AdminPageGate } from "./AdminPageGate";

export const instant = false;

export const metadata = buildPageMetadata({
  title: "จัดการวิดีโอ",
  description: "ห้องแอดมินจัดการคลิปวิดีโอ",
  path: "/admin",
  noIndex: true,
});

export default function AdminPage() {
  return (
    <Suspense
      fallback={<p className="text-sm text-[var(--note-muted)]">กำลังตรวจสอบสิทธิ์แอดมิน…</p>}
    >
      <AdminPageGate />
    </Suspense>
  );
}
