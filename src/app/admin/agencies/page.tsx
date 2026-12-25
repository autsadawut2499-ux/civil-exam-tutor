import { Suspense } from "react";

import { buildPageMetadata } from "@/lib/seo/metadata";

import { AdminAgenciesGate } from "./AdminAgenciesGate";

export const instant = false;

export const metadata = buildPageMetadata({
  title: "แอดมินจัดการการ์ดหน่วยงาน",
  description: "สร้างและจัดการการ์ดหน่วยงานพร้อมแนวข้อสอบเชื่อมต่อระบบ AI",
  path: "/admin/agencies",
  noIndex: true,
});

export default function AdminAgenciesPage() {
  return (
    <Suspense
      fallback={
        <p className="text-sm text-[var(--note-muted)]">
          กำลังตรวจสอบสิทธิ์แอดมิน…
        </p>
      }
    >
      <AdminAgenciesGate />
    </Suspense>
  );
}
