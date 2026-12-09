import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { AdminVideosPanel } from "@/components/admin/AdminVideosPanel";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-auth";

export async function AdminPageGate() {
  await connection();
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (!verifyAdminToken(token)) {
    redirect("/admin/login?next=/admin");
  }
  return <AdminVideosPanel />;
}