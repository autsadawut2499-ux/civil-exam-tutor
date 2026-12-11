import { NextResponse } from "next/server";

import {
  clearUserAuthCookieHeader,
  readUserAuthFromRequest,
} from "@/lib/user-auth";
import { getAuthenticatedUserById } from "@/modules/auth/service";

export async function GET(request: Request) {
  const auth = readUserAuthFromRequest(request);
  if (!auth) {
    return NextResponse.json(
      { authenticated: false, user: null },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  const user = await getAuthenticatedUserById(auth.userId);
  if (!user) {
    const response = NextResponse.json(
      { authenticated: false, user: null },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
    response.headers.set("Set-Cookie", clearUserAuthCookieHeader());
    return response;
  }

  return NextResponse.json(
    { authenticated: true, user },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
