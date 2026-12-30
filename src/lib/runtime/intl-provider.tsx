"use client";

import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { PlatformSettings } from "@/lib/site/platform";
import { LoadingBar } from "@/components/layout/loading-bar";

/**
 * next-intl's server entry is an async component that reads its configuration from a
 * request, which a static export does not have. The client provider takes the locale and
 * messages directly (both bundles are small enough to ship with the page).
 */
export function IntlProvider({ locale, children }: { locale: "ar" | "en"; children: ReactNode }) {
  return (
    <NextIntlClientProvider locale={locale} messages={locale === "ar" ? ar : en} timeZone="Africa/Tripoli">
      <LoadingBar />
      <PlatformSettings />
      {children}
    </NextIntlClientProvider>
  );
}
