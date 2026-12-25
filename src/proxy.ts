import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { hasDatabase, SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "@/db/env";
import { loginCookie, STAY_COOKIE } from "@/db/login-cookies";

/** Keeps the login fresh. Pages check for themselves who may see them. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!hasDatabase) return response;
  const db = createServerClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(updates, headers) {
        for (const { name, value } of updates) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        const stay = request.cookies.has(STAY_COOKIE);
        for (const { name, value, options } of updates) response.cookies.set(name, value, loginCookie(options, stay));
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
      },
    },
  });
  await db.auth.getClaims();
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|api/|.*\\.(?:png|svg|ico)$).*)"],
};
