import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { AdminNewsPanel } from "@/components/admin/AdminNewsPanel";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-auth";

export async function AdminNewsGate() {
  await connection();
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (!verifyAdminToken(token)) {
    redirect("/admin/login?next=/admin/news");
  }
  return <AdminNewsPanel />;
}
