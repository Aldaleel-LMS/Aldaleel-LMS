"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import type { Role } from "@/lib/auth/roles";
import { sortableItemClass, useSortableOrder } from "@/components/ui/use-sortable-order";

const ITEMS: {
  href: string;
  label: "student" | "admin" | "registrar" | "account";
  roles: Role[] | "all";
}[] = [
  { href: "/learn", label: "student", roles: ["student"] },
  { href: "/admin", label: "admin", roles: ["admin", "trainer"] },
  { href: "/admin/registration", label: "registrar", roles: ["registrar"] },
  { href: "/account", label: "account", roles: "all" },
];

export function PortalNav({ roles }: { roles: Role[] }) {
  const t = useTranslations("Portal");
  const ts = useTranslations("Sortable");
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  const visible = ITEMS.filter(
    (i) => i.roles === "all" || roles.includes("admin") || i.roles.some((r) => roles.includes(r)),
  );
  const { ordered, getItemProps, customized, reset } = useSortableOrder(
    `portal-nav:${[...roles].sort().join(",")}`,
    visible,
    (item) => item.href,
  );
  return (
    <nav
      aria-label={t("nav")}
      aria-describedby="portal-sortable-hint"
      className="flex gap-1 overflow-x-auto md:flex-col"
    >
      <span id="portal-sortable-hint" className="sr-only">
        {ts("hint")}
      </span>
      {ordered.map((item) => {
        const within = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
        // The deepest matching item wins (/admin/registration is inside /admin).
        const active =
          within(item.href) && !visible.some((o) => o.href.length > item.href.length && within(o.href));
        const look = `whitespace-nowrap rounded-lg px-3 py-2.5 ${sortableItemClass} ${
          active
            ? "bg-brand text-white hover:text-white"
            : "text-[#D5DFE1] hover:bg-white/10 hover:text-white"
        }`;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`no-underline ${look}`}
            {...getItemProps(item.href)}
          >
            {t(item.label)}
          </Link>
        );
      })}
      {customized ? (
        <button
          type="button"
          onClick={reset}
          className="whitespace-nowrap px-3 py-1 text-start text-xs text-[#D5DFE1] hover:text-white"
        >
          {ts("reset")}
        </button>
      ) : null}
    </nav>
  );
}
