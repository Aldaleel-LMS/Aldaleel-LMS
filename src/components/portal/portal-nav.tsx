"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import type { Role } from "@/lib/auth/roles";

const ITEMS: {
  href: string;
  label: "student" | "trainer" | "registrar" | "admin" | "account";
  roles: Role[] | "all";
}[] = [
  { href: "/learn", label: "student", roles: ["student"] },
  { href: "/trainer", label: "trainer", roles: ["trainer"] },
  { href: "/registrar", label: "registrar", roles: ["registrar"] },
  { href: "/admin", label: "admin", roles: ["admin"] },
  { href: "/account", label: "account", roles: "all" },
];

export function PortalNav({ roles }: { roles: Role[] }) {
  const t = useTranslations("Portal");
  const pathname = usePathname();
  const visible = ITEMS.filter(
    (i) => i.roles === "all" || roles.includes("admin") || i.roles.some((r) => roles.includes(r)),
  );
  return (
    <nav aria-label={t("nav")} className="flex gap-1 overflow-x-auto md:flex-col">
      {visible.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap rounded-lg px-3 py-2.5 no-underline ${
              active
                ? "bg-brand text-white hover:text-white"
                : "text-[#DCDDF2] hover:bg-white/10 hover:text-white"
            }`}
          >
            {t(item.label)}
          </Link>
        );
      })}
    </nav>
  );
}
