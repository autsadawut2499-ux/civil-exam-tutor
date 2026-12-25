import Link from "next/link";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { AdminVideosPanel } from "@/components/admin/AdminVideosPanel";
import { isServerCookiesAdmin } from "@/lib/admin-access";

export async function AdminPageGate() {
  await connection();
  const jar = await cookies();
  if (!(await isServerCookiesAdmin(jar))) {
    redirect("/admin/login?next=/admin");
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <Link
          href="/admin/news"
          className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
        >
          จัดการข่าวสารและประกาศสอบ
        </Link>
        <Link
          href="/admin/agencies"
          className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
        >
          จัดการการ์ดหน่วยงาน
        </Link>
        <Link
          href="/admin"
          className="rounded-full bg-blue-700 px-3.5 py-1.5 text-xs font-bold text-white"
        >
          จัดการวิดีโอ
        </Link>
      </div>
      <AdminVideosPanel />
    </div>
  );
}
