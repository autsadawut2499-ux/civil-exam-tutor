import { NextResponse } from "next/server";

import { clearUserAuthCookieHeader } from "@/lib/user-auth";

export async function POST() {
  const response = NextResponse.json({ ok: true, authenticated: false });
  response.headers.set("Set-Cookie", clearUserAuthCookieHeader());
  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
}
