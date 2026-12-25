import { Suspense } from "react";

import { ApplicationsScreen } from "@/components/applications/ApplicationsScreen";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata = buildPageMetadata({
  title: "สถานะการสมัครสอบ",
  description:
    "ติดตามสถานะการสมัครสอบ วันเปิด-ปิดรับสมัคร กำหนดการสอบ และเอกสารที่เกี่ยวข้อง",
  path: "/applications",
  noIndex: true,
});

export default function ApplicationsPage() {
  return (
    <Suspense
      fallback={
        <div className="applications-page">
          <div className="ed-card p-8 text-center text-sm text-slate-500">
            กำลังโหลดรายการสมัครสอบ...
          </div>
        </div>
      }
    >
      <ApplicationsScreen />
    </Suspense>
  );
}
