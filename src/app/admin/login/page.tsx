import { Suspense } from "react";

import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata = buildPageMetadata({
  title: "ปลดล็อกแอดมิน",
  description: "เข้าสู่ระบบแอดมิน",
  path: "/admin/login",
  noIndex: true,
});

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-600">กำลังโหลด…</p>}>
      <AdminLoginForm />
    </Suspense>
  );
}
