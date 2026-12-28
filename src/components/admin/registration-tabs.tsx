"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

/** The parts of Registration and collection. */
export function RegistrationTabs() {
  const t = useTranslations("Registration");
  const ts = useTranslations("Subscribers");
  const path = usePathname();
  const onCollection = /\/registration\/(collection|receipt)/.test(path);
  const onSubscribers = path.startsWith("/registration/subscribers");
  const tabs = [
    { href: "/registration", label: t("tab.register"), active: !onCollection && !onSubscribers },
    { href: "/registration/collection", label: t("tab.collect"), active: onCollection },
    { href: "/registration/subscribers", label: ts("title"), active: onSubscribers },
  ];
  return (
    <div className="flex gap-2 border-b border-line print:hidden">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={`-mb-px border-b-2 px-4 py-2 font-semibold no-underline ${tab.active ? "border-brand text-brand" : "border-transparent text-muted"}`}
        >
          {tab.label}
        </Link>
      ))}
    </div>
  );
}
