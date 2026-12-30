"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

/** Switches language while staying on the same page. */
export function LocaleSwitcher() {
  // A static export knows the query only in the browser, hence the Suspense boundary.
  return (
    <Suspense fallback={<SwitchLink query="" />}>
      <SwitchWithQuery />
    </Suspense>
  );
}

/** Keeps the query: detail pages name what they show there (?slug=, ?id=, ?tab=). */
function SwitchWithQuery() {
  const locale = useLocale();
  const other = locale === "ar" ? "en" : "ar";
  const params = new URLSearchParams(useSearchParams().toString());
  // After signing in, "next" should lead to the language now chosen.
  const next = params.get("next");
  if (next?.startsWith(`/${locale}/`)) params.set("next", `/${other}${next.slice(locale.length + 1)}`);
  return <SwitchLink query={params.toString()} />;
}

function SwitchLink({ query }: { query: string }) {
  const t = useTranslations("Common");
  const locale = useLocale();
  const pathname = usePathname();
  const other = locale === "ar" ? "en" : "ar";

  return (
    <Link
      href={query ? `${pathname}?${query}` : pathname}
      locale={other}
      hrefLang={other}
      lang={other}
      title={t("switchToLabel")}
      data-testid="locale-switcher"
      className="inline-flex min-h-11 items-center rounded-lg border border-white/30 bg-white/5 px-2.5 text-sm sm:px-3 font-medium text-white no-underline hover:bg-white/15 hover:text-white"
    >
      {t("switchTo")}
    </Link>
  );
}
