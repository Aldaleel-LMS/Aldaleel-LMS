"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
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

/** The two views of the management overview, listed under its side-menu item. */
function OverviewChoices({ mainLabel, onPick }: { mainLabel: string; onPick: () => void }) {
  const t = useTranslations("Permissions");
  const onOverview = usePathname().replace(/(.)\/$/, "$1") === "/admin";
  const permissions = useSearchParams().get("view") === "permissions";
  const choices = [
    { href: "/admin", label: mainLabel, on: onOverview && !permissions },
    { href: "/admin?view=permissions", label: t("viewPermissions"), on: onOverview && permissions },
  ];
  return (
    <ul className="flex gap-1 md:flex-col md:ps-3">
      {choices.map((choice) => (
        <li key={choice.href}>
          <Link
            href={choice.href}
            onClick={onPick}
            aria-current={choice.on ? "page" : undefined}
            className={`block whitespace-nowrap rounded-lg px-3 py-2 no-underline ${
              choice.on
                ? "bg-white/15 text-white hover:text-white"
                : "text-[#DCDDF2] hover:bg-white/10 hover:text-white"
            }`}
          >
            {choice.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function PortalNav({ roles }: { roles: Role[] }) {
  const t = useTranslations("Portal");
  const ts = useTranslations("Sortable");
  const tp = useTranslations("Permissions");
  const [open, setOpen] = useState(false);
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
            : "text-[#DCDDF2] hover:bg-white/10 hover:text-white"
        }`;
        if (item.href === "/admin") {
          return (
            <div key={item.href} className="flex gap-1 md:flex-col" {...getItemProps(item.href)}>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className={`flex items-center justify-between gap-2 text-start ${look}`}
              >
                {t(roles.includes("admin") ? "systemAdmin" : item.label)}
                <span aria-hidden="true">{open ? "▴" : "▾"}</span>
              </button>
              {open ? (
                <Suspense fallback={null}>
                  <OverviewChoices
                    mainLabel={tp(roles.includes("admin") ? "viewMainAdmin" : "viewMainTrainer")}
                    onPick={() => setOpen(false)}
                  />
                </Suspense>
              ) : null}
            </div>
          );
        }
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
          className="whitespace-nowrap px-3 py-1 text-start text-xs text-[#DCDDF2] hover:text-white"
        >
          {ts("reset")}
        </button>
      ) : null}
    </nav>
  );
}
