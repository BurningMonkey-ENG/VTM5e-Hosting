import type { CookieOptions } from "@supabase/ssr";

/**
 * Set only while someone asked to stay logged in. Supabase always gives its login cookies 400 days, but EU
 * guidance wants consent for a login that outlasts the browser session. Scripts read it too, so it is not httpOnly.
 */
export const STAY_COOKIE = "stay-logged-in";
export const STAY_SECONDS = 400 * 24 * 60 * 60;

/** Options for a login cookie. Without a lifetime, the browser drops the cookie when it closes. */
export function loginCookie(options: CookieOptions, stay: boolean): CookieOptions {
  // A lifetime of 0 deletes a cookie, so that one stays.
  if (stay || options.maxAge === 0) return options;
  const { maxAge: _maxAge, expires: _expires, ...session } = options;
  return session;
}
