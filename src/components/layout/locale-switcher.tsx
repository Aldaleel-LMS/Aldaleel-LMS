"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

/** Switches language while staying on the same page. */
export function LocaleSwitcher() {
  const t = useTranslations("Common");
  const locale = useLocale();
  const pathname = usePathname();
  const other = locale === "ar" ? "en" : "ar";

  return (
    <Link
      href={pathname}
      locale={other}
      hrefLang={other}
      lang={other}
      aria-label={t("switchToLabel")}
      data-testid="locale-switcher"
      className="inline-flex min-h-11 items-center rounded-lg border border-line bg-white px-2.5 text-sm sm:px-3 font-medium text-ink no-underline hover:border-brand-2"
    >
      {t("switchTo")}
    </Link>
  );
}
