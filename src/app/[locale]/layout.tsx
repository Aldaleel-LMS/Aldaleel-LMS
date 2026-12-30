import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Alexandria, Cairo, IBM_Plex_Sans_Arabic } from "next/font/google";
import { hasLocale } from "next-intl";
import { IntlProvider } from "@/lib/runtime/intl-provider";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { localeDirection, routing } from "@/i18n/routing";
import { LOOK_SCRIPT } from "@/lib/site/look-script";
import { publicEnv } from "@/lib/env";
import "../globals.css";

/**
 * GitHub Pages cannot send HTTP headers, so the policy is a <meta> tag. A meta policy
 * cannot carry frame-ancestors, and Next's inline bootstrap scripts need 'unsafe-inline'.
 */
function contentSecurityPolicy() {
  const api = publicEnv.NEXT_PUBLIC_SUPABASE_URL;
  const ws = api.replace(/^http/, "ws");
  return [
    "default-src 'self'",
    // React's dev build needs eval() for debugging; production never does.
    `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' ${api} ${ws}`,
    // Course videos come from the private storage bucket or a direct https link.
    "media-src 'self' https:",
    // blob: is the stamped copy of a document, shown inside the page.
    "frame-src blob: https://www.youtube-nocookie.com https://player.vimeo.com https://iframe.mediadelivery.net",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-arabic",
  display: "swap",
});

const alexandria = Alexandria({ subsets: ["arabic", "latin"], variable: "--font-alexandria", display: "swap" });

// Offered under Platform settings; downloaded only when chosen.
const cairo = Cairo({ subsets: ["arabic", "latin"], variable: "--font-cairo", display: "swap", preload: false });

// Only /ar and /en exist; anything else is a 404 page.
export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  return {
    metadataBase: new URL(publicEnv.NEXT_PUBLIC_SITE_URL),
    title: { default: t("title"), template: `%s · ${t("siteName")}` },
    description: t("description"),
    applicationName: t("siteName"),
    alternates: { languages: { ar: "/ar", en: "/en" } },
    openGraph: { siteName: t("siteName"), locale: locale === "ar" ? "ar_LY" : "en_US", type: "website" },
  };
}

export const viewport: Viewport = { themeColor: "#06152A" };

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("Common");

  return (
    <html lang={locale} dir={localeDirection[locale]} className={`${plexArabic.variable} ${alexandria.variable} ${cairo.variable}`} suppressHydrationWarning>
      <head>
        <meta httpEquiv="Content-Security-Policy" content={contentSecurityPolicy()} />
        <meta name="referrer" content="strict-origin-when-cross-origin" />
        <script dangerouslySetInnerHTML={{ __html: LOOK_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2"
        >
          {t("skipToContent")}
        </a>
        <IntlProvider locale={locale}>{children}</IntlProvider>
      </body>
    </html>
  );
}
