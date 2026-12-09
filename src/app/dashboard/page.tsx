import { Suspense } from "react";

import { DashboardClient } from "@/components/DashboardClient";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata = buildPageMetadata({
  title: "วิเคราะห์ผลสอบ",
  description:
    "วิเคราะห์ผลสอบนายช่างโยธา จุดอ่อนรายหัวข้อ ความแม่นยำรายหมวด และแนวโน้มคะแนน",
  path: "/dashboard",
  noIndex: true,
});

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="dashboard-screen">
          <p className="dashboard-status">กำลังโหลดสถิติ…</p>
        </div>
      }
    >
      <DashboardClient />
    </Suspense>
  );
}
