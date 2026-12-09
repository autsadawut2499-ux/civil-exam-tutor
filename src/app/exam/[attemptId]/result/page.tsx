import { Suspense } from "react";

import { buildPageMetadata } from "@/lib/seo/metadata";

import { ResultPageClient } from "./ResultPageClient";

export const instant = false;

export const metadata = buildPageMetadata({
  title: "ผลการสอบ",
  description: "หน้าผลสอบและเฉลยส่วนตัว — ไม่ถูกจัดทำดัชนีโดยเครื่องมือค้นหา",
  path: "/exam",
  noIndex: true,
});

export default function ExamResultPage() {
  return (
    <Suspense fallback={<p className="text-slate-600">กำลังโหลดผล…</p>}>
      <ResultPageClient />
    </Suspense>
  );
}
