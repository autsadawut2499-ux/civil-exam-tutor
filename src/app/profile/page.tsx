import { Suspense } from "react";

import { ProfileScreen } from "@/components/profile/ProfileScreen";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata = buildPageMetadata({
  title: "โปรไฟล์และการเข้าสู่ระบบ",
  description:
    "จัดการโปรไฟล์ผู้ใช้งานและเข้าสู่ระบบด้วยเบอร์โทรและรหัส PIN 6 หลัก (ไม่บังคับล็อกอิน)",
  path: "/profile",
  noIndex: true,
});

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="profile-screen">
          <div className="profile-body">
            <div className="ed-card p-6 text-center text-sm text-slate-500">
              กำลังโหลดโปรไฟล์...
            </div>
          </div>
        </div>
      }
    >
      <ProfileScreen />
    </Suspense>
  );
}
