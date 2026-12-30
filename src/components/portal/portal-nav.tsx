"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { type Role, studiesNot } from "@/lib/auth/roles";
import { Icon, type IconName } from "@/components/ui/icon";

const ITEMS: {
  href: string;
  label: "admin" | "trainer" | "registration" | "student" | "account";
  icon: IconName;
  roles: Role[] | "all";
}[] = [
  { href: "/admin", label: "admin", icon: "dashboard", roles: ["admin"] },
  { href: "/trainer", label: "trainer", icon: "people", roles: ["trainer"] },
  { href: "/registration", label: "registration", icon: "wallet", roles: ["admin", "registrar"] },
  { href: "/learn", label: "student", icon: "book", roles: "all" },
  { href: "/account", label: "account", icon: "user", roles: "all" },
];

export function PortalNav({ roles }: { roles: Role[] }) {
  const t = useTranslations("Portal");
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  // The administrator sees every panel but the trainee one, which is for those who study.
  const visible = ITEMS.filter((i) =>
    roles.includes("admin") ? i.href !== "/learn" && (i.href !== "/trainer" || roles.includes("trainer")) : !(i.href === "/learn" && studiesNot(roles)) && (i.roles === "all" || i.roles.some((r) => roles.includes(r))),
  );
  return (
    <nav aria-label={t("nav")} className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
      {visible.map((item) => {
        // A trainer's course screens live under /admin; they belong to the trainer panel.
        const borrowed = item.href === "/trainer" && !roles.includes("admin") && pathname.startsWith("/admin/");
        const active = borrowed || pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2.5 md:whitespace-normal no-underline ${
              active ? "bg-brand text-white hover:text-white" : "text-[#d7e2ef] hover:bg-white/10 hover:text-white"
            }`}
          >
            <Icon name={item.icon} />
            {t(item.label)}
          </Link>
        );
      })}
    </nav>
  );
}
