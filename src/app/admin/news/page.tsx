import { Suspense } from "react";

import { buildPageMetadata } from "@/lib/seo/metadata";

import { AdminNewsGate } from "./AdminNewsGate";

export const instant = false;

export const metadata = buildPageMetadata({
  title: "แอดมินจัดการข่าวสารและประกาศสอบ",
  description: "ห้องแอดมินสำหรับเพิ่ม แก้ไข ลบ และปักหมุดกระดานข่าวสารและประกาศสอบ",
  path: "/admin/news",
  noIndex: true,
});

export default function AdminNewsPage() {
  return (
    <Suspense
      fallback={
        <p className="text-sm text-[var(--note-muted)]">
          กำลังตรวจสอบสิทธิ์แอดมิน…
        </p>
      }
    >
      <AdminNewsGate />
    </Suspense>
  );
}
