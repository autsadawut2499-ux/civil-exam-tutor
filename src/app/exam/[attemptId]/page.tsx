import { Suspense } from "react";

import { buildPageMetadata } from "@/lib/seo/metadata";

import { ExamPageClient } from "./ExamPageClient";

export const instant = false;

export const metadata = buildPageMetadata({
  title: "กำลังทำข้อสอบ",
  description: "หน้าทำข้อสอบส่วนตัว — ไม่ถูกจัดทำดัชนีโดยเครื่องมือค้นหา",
  path: "/exam",
  noIndex: true,
});

export default function ExamPage() {
  return (
    <Suspense fallback={<p className="text-slate-600">กำลังโหลด…</p>}>
      <ExamPageClient />
    </Suspense>
  );
}
