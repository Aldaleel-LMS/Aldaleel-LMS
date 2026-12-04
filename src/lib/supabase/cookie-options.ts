import type { CookieOptions } from "@supabase/ssr";

/**
 * Session cookies are Secure in production and SameSite=Lax. They stay readable by the
 * Supabase browser client (needed to refresh the session), so they are not HttpOnly;
 * the CSP and the absence of user-supplied HTML are what protect them from scripts.
 */
export function hardenCookie(options: CookieOptions = {}): CookieOptions {
  return { ...options, sameSite: "lax", secure: process.env.NODE_ENV === "production" };
}
