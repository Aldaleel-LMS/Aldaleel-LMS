/**
 * Content-Security-Policy with a per-request nonce.
 * The proxy builds one policy per page request and passes the nonce to Next.js, which
 * stamps it on every script it emits. 'strict-dynamic' lets those trusted scripts load
 * their chunks; 'self' is only a fallback for browsers that ignore it. No 'unsafe-inline'
 * for scripts, and no 'unsafe-eval' outside development.
 * Styles keep 'unsafe-inline': React style attributes and Next's inline styles need it,
 * and style injection cannot run code.
 */
const isDev = process.env.NODE_ENV !== "production";

function supabaseOrigin(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return "";
  }
}

export function buildCsp(nonce: string): string {
  const supabase = supabaseOrigin();
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${supabase ? ` ${supabase}` : ""}`,
    "font-src 'self' data:",
    `connect-src 'self'${supabase ? ` ${supabase} ${supabase.replace(/^https:/, "wss:")}` : ""}${isDev ? " ws:" : ""}`,
    "frame-src https://www.youtube-nocookie.com https://player.vimeo.com https://iframe.mediadelivery.net",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

/** For responses the proxy does not handle (API routes, the email-confirm redirect): no content at all. */
export const LOCKED_DOWN_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'";

export function newNonce(): string {
  return btoa(crypto.randomUUID());
}
