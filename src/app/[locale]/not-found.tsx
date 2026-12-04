"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";

export default function NotFound() {
  const t = useTranslations("NotFound");
  const common = useTranslations("Common");
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-4"
    >
      <h1 className="text-3xl font-bold text-brand">{t("title")}</h1>
      <p className="text-muted">{t("body")}</p>
      <Link href="/" className={buttonStyles.primary}>
        {common("home")}
      </Link>
    </main>
  );
}
