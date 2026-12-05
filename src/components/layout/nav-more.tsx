"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

/** Desktop menu for the secondary links, so the header stays on one line. */
export function NavMore({ items }: { items: { href: string; label: string }[] }) {
  const t = useTranslations("Nav");
  // A new key per page closes the menu after a link in it is followed.
  const pathname = usePathname();
  return (
    <details key={pathname} className="relative hidden xl:block">
      <summary className="flex cursor-pointer list-none items-center gap-1 whitespace-nowrap rounded-lg px-3 py-2 hover:bg-brand-light">
        {t("more")}
        <span aria-hidden="true">▾</span>
      </summary>
      <div className="absolute end-0 top-full z-50 mt-1 flex min-w-56 flex-col rounded-lg border border-line bg-white p-1 shadow-lg">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rounded-lg px-3 py-2 text-ink no-underline hover:bg-brand-light"
          >
            {item.label}
          </Link>
        ))}
      </div>
    </details>
  );
}
