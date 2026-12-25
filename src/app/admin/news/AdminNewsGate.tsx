import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { AdminNewsPanel } from "@/components/admin/AdminNewsPanel";
import { isServerCookiesAdmin } from "@/lib/admin-access";

export async function AdminNewsGate() {
  await connection();
  const jar = await cookies();
  if (!(await isServerCookiesAdmin(jar))) {
    redirect("/admin/login?next=/admin/news");
  }
  return <AdminNewsPanel />;
}
