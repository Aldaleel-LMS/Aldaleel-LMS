"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/** The sections inside Registration and collection. */
export function RegistrationTabs() {
  const t = useTranslations("AdminTabs");
  return (
    <div className="flex gap-2 border-b border-line">
      <Link href="/registration" aria-current="page" className="-mb-px border-b-2 border-brand px-4 py-2 font-semibold text-brand no-underline">
        {t("users")}
      </Link>
    </div>
  );
}
