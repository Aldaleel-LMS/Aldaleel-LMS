import { routing, type Locale } from "@/i18n/routing";

/** Portal prefixes that require a signed-in user (role checks happen on the server). */
export const PROTECTED_PREFIXES = ["/learn", "/trainer", "/registrar", "/admin", "/account"] as const;

export function splitLocale(pathname: string): { locale: Locale; rest: string } {
  const [, first, ...others] = pathname.split("/");
  if ((routing.locales as readonly string[]).includes(first)) {
    return { locale: first as Locale, rest: "/" + others.join("/") };
  }
  return { locale: routing.defaultLocale, rest: pathname };
}

export function isProtectedPath(rest: string): boolean {
  return PROTECTED_PREFIXES.some((p) => rest === p || rest.startsWith(`${p}/`));
}

/**
 * Only allow redirects back to a same-site, locale-prefixed path. Anything else
 * (absolute URLs, protocol-relative "//evil.com", backslashes) falls back.
 */
export function safeNextPath(next: string | null | undefined, locale: Locale): string {
  const fallback = `/${locale}/learn`;
  if (!next || typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  const { locale: l } = splitLocale(next);
  if (!next.startsWith(`/${l}`)) return fallback;
  return next;
}
