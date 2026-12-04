import createIntlMiddleware from "next-intl/middleware";
import { type NextRequest, NextResponse } from "next/server";
import { routing } from "@/i18n/routing";
import { refreshSession } from "@/lib/supabase/proxy";
import { buildCsp, newNonce } from "@/lib/security/csp";
import { isProtectedPath, splitLocale } from "@/lib/auth/paths";

const intl = createIntlMiddleware(routing);

export async function proxy(request: NextRequest) {
  // One nonce per request. Next.js reads it from the request's CSP header and stamps
  // it on the scripts it renders; the browser enforces the same policy from the response.
  const nonce = newNonce();
  const csp = buildCsp(nonce);
  request.headers.set("x-nonce", nonce);
  request.headers.set("content-security-policy", csp);
  const response = intl(request);
  response.headers.set("Content-Security-Policy", csp);

  // next-intl redirected (e.g. "/" -> "/ar"): let the browser follow it first.
  if (response.headers.get("location")) return response;

  const userId = await refreshSession(request, response);
  const { locale, rest } = splitLocale(request.nextUrl.pathname);

  if (!userId && isProtectedPath(rest)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}/auth/login`;
    url.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }

  if (isProtectedPath(rest)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "private, no-store");
  }

  return response;
}

export const config = {
  // Everything except API routes, Next internals and files with an extension.
  matcher: ["/((?!api|_next|_vercel|auth/confirm|.*\\..*).*)"],
};
