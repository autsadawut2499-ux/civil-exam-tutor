import { jsonOk } from "@/lib/http";
import { clearUserAuthCookieHeader } from "@/lib/user-auth";

export async function POST() {
  return jsonOk(
    { authenticated: false, user: null },
    {
      headers: {
        "Set-Cookie": clearUserAuthCookieHeader(),
      },
    },
  );
}
