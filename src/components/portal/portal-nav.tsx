"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { type Role, studiesNot } from "@/lib/auth/roles";

const ITEMS: {
  href: string;
  label: "admin" | "trainer" | "registration" | "student" | "account";
  roles: Role[] | "all";
}[] = [
  { href: "/admin", label: "admin", roles: ["admin"] },
  { href: "/trainer", label: "trainer", roles: ["trainer"] },
  { href: "/registration", label: "registration", roles: ["admin", "registrar"] },
  { href: "/learn", label: "student", roles: "all" },
  { href: "/account", label: "account", roles: "all" },
];

export function PortalNav({ roles }: { roles: Role[] }) {
  const t = useTranslations("Portal");
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  // The administrator sees every panel but the trainee one, which is for those who study.
  const visible = ITEMS.filter((i) =>
    roles.includes("admin") ? i.href !== "/learn" && (i.href !== "/trainer" || roles.includes("trainer")) : !(i.href === "/learn" && studiesNot(roles)) && (i.roles === "all" || i.roles.some((r) => roles.includes(r))),
  );
  return (
    <nav aria-label={t("nav")} className="flex gap-1 overflow-x-auto md:flex-col">
      {visible.map((item) => {
        // A trainer's course screens live under /admin; they belong to the trainer panel.
        const borrowed = item.href === "/trainer" && !roles.includes("admin") && pathname.startsWith("/admin/");
        const active = borrowed || pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap rounded-lg px-3 py-2.5 no-underline ${
              active ? "bg-brand text-white hover:text-white" : "text-[#D5DFE1] hover:bg-white/10 hover:text-white"
            }`}
          >
            {t(item.label)}
          </Link>
        );
      })}
    </nav>
  );
}
