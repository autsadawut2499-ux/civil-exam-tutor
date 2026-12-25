import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { AdminAgenciesPanel } from "@/components/admin/AdminAgenciesPanel";
import { isServerCookiesAdmin } from "@/lib/admin-access";

export async function AdminAgenciesGate() {
  await connection();
  const jar = await cookies();
  if (!(await isServerCookiesAdmin(jar))) {
    redirect("/admin/login?next=/admin/agencies");
  }
  return <AdminAgenciesPanel />;
}
