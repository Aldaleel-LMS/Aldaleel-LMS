"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { PermissionNav } from "@/components/permissions/permission-nav";
import { REGISTRAR_NAV_MENUS, REGISTRAR_SECTIONS } from "@/lib/permissions/sections";

// Exactly the five sections of the officer's brief.
const ITEMS = [
  { href: "/registrar", label: "overview" },
  { href: "/registrar/requests", label: "requests" },
  { href: "/registrar/trainees", label: "trainees" },
  { href: "/registrar/payments", label: "payments" },
  { href: "/registrar/receipts", label: "receipts" },
] as const;

export function RegistrarNav() {
  const t = useTranslations("Registrar.nav");
  const pathname = usePathname();
  const items = ITEMS.map((item) => ({
    href: item.href,
    label: t(item.label),
    active:
      item.href === "/registrar"
        ? pathname === "/registrar"
        : pathname === item.href || pathname.startsWith(`${item.href}/`),
  }));
  return (
    <PermissionNav
      items={items}
      ariaLabel={t("label")}
      scope="registrar"
      sections={REGISTRAR_SECTIONS}
      menus={REGISTRAR_NAV_MENUS}
      detailsHref="/registrar?view=permissions"
    />
  );
}
