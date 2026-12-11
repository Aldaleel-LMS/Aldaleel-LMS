"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { PermissionNav } from "@/components/permissions/permission-nav";
import { TRAINER_NAV_MENUS, TRAINER_SECTIONS } from "@/lib/permissions/sections";

const ITEMS = [
  { href: "/trainer", label: "overview" },
  { href: "/trainer/groups", label: "groups" },
  { href: "/trainer/sessions", label: "sessions" },
  { href: "/trainer/materials", label: "materials" },
  { href: "/trainer/reports", label: "reports" },
  { href: "/trainer/questions", label: "questions" },
  { href: "/trainer/tutor", label: "tutor" },
  { href: "/trainer/permissions", label: "permissions" },
] as const;

export function TrainerNav() {
  const t = useTranslations("Trainer.nav");
  const pathname = usePathname();
  const items = ITEMS.map((item) => ({
    href: item.href,
    label: t(item.label),
    active:
      item.href === "/trainer"
        ? pathname === "/trainer"
        : pathname === item.href || pathname.startsWith(`${item.href}/`),
  }));
  return (
    <PermissionNav
      items={items}
      ariaLabel={t("label")}
      scope="trainer"
      sections={TRAINER_SECTIONS}
      menus={TRAINER_NAV_MENUS}
      detailsHref="/trainer/permissions"
    />
  );
}
