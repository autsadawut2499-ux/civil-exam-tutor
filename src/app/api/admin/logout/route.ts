import { ADMIN_COOKIE } from "@/lib/admin-auth";

export async function POST() {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Set-Cookie": `${ADMIN_COOKIE}=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax${secure}`,
    },
  });
}