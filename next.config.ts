import type { NextConfig } from "next";
import { LOCKED_DOWN_CSP } from "./src/lib/security/csp";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const securityHeaders = [
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  // Cache Components is off for phase 1: next-intl and Supabase cookie sessions
  // are both request-time; we revisit once the public catalog lands (phase 2).
  cacheComponents: false,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Pages get a nonce-based CSP from src/proxy.ts. These paths bypass the proxy.
      {
        source: "/(api|auth/confirm)/:path*",
        headers: [{ key: "Content-Security-Policy", value: LOCKED_DOWN_CSP }],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
