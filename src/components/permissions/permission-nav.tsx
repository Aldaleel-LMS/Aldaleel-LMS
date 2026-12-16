"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";
import { resetOrderClass, sortableItemClass, useSortableOrder } from "@/components/ui/use-sortable-order";
import type { NavMenuEntry } from "@/lib/permissions/sections";

type Item = { href: string; label: string; active: boolean };

const lines = (text: string) => text.split("\n").filter((l) => l.trim() && l.trim() !== "—");

/**
 * A portal's tab row where every tab that has permissions gets a ▾ button. The button opens a
 * menu under the row with exactly what the role may do in that item (a link per action) and,
 * greyed, what it may not. It only explains and links: the database enforces every permission.
 */
export function PermissionNav({
  items,
  ariaLabel,
  menus,
  detailsHref,
  orderKey,
}: {
  items: Item[];
  ariaLabel: string;
  menus: Record<string, NavMenuEntry[]>;
  detailsHref: string;
  /** Where the user's tab arrangement is remembered (include the role when the tabs depend on it). */
  orderKey: string;
}) {
  const t = useTranslations("Permissions");
  const ts = useTranslations("Sortable");
  const pathname = usePathname();
  // The menu belongs to the page it was opened on, so it closes by itself on navigation.
  const [open, setOpen] = useState<{ href: string; path: string } | null>(null);
  const openHref = open && open.path === pathname ? open.href : null;

  useEffect(() => {
    if (!openHref) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openHref]);

  const { ordered, getItemProps, customized, reset } = useSortableOrder(orderKey, items, (item) => item.href);
  const openItem = items.find((i) => i.href === openHref);
  const openSections = openHref ? (menus[openHref] ?? []) : [];

  return (
    <div className="flex flex-col gap-2">
      <nav
        aria-label={ariaLabel}
        aria-describedby="sortable-hint"
        className="-mx-1 flex gap-1 overflow-x-auto border-b border-line pb-px"
      >
        <span id="sortable-hint" className="sr-only">
          {ts("hint")}
        </span>
        {ordered.map((item) => {
          const hasMenu = (menus[item.href] ?? []).length > 0;
          const expanded = openHref === item.href;
          return (
            <div
              key={item.href}
              className={`flex shrink-0 items-center rounded-t-lg border-b-[3px] transition-colors ${sortableItemClass} ${
                item.active ? "border-brand bg-brand-light" : "border-transparent hover:bg-brand-light/60"
              }`}
              {...getItemProps(item.href)}
            >
              <Link
                href={item.href}
                draggable={false}
                aria-current={item.active ? "page" : undefined}
                className={`whitespace-nowrap py-2.5 ps-3 text-sm no-underline ${hasMenu ? "pe-1" : "pe-3"} ${
                  item.active ? "font-bold text-brand" : "text-muted hover:text-brand"
                }`}
              >
                {item.label}
              </Link>
              {hasMenu ? (
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls="permission-menu"
                  title={t("menuOpen", { item: item.label })}
                  onClick={() => setOpen(expanded ? null : { href: item.href, path: pathname })}
                  className={`me-1 flex size-7 items-center justify-center rounded-md text-xs hover:bg-brand-light ${
                    expanded ? "bg-white text-brand" : item.active ? "text-brand" : "text-muted"
                  }`}
                >
                  <span aria-hidden="true" className={expanded ? "rotate-180" : undefined}>
                    ▾
                  </span>
                  <span className="sr-only">{t("menuOpen", { item: item.label })}</span>
                </button>
              ) : null}
            </div>
          );
        })}
        {customized ? (
          <button type="button" onClick={reset} className={resetOrderClass}>
            {ts("reset")}
          </button>
        ) : null}
      </nav>

      {openItem ? (
        <div
          id="permission-menu"
          role="region"
          aria-label={t("menuTitle", { item: openItem.label })}
          className="flex flex-col gap-4 rounded-xl border border-line bg-white p-4 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-brand">{t("menuTitle", { item: openItem.label })}</h2>
            <div className="flex items-center gap-3 text-sm">
              <Link href={detailsHref}>{t("menuAll")}</Link>
              <button type="button" onClick={() => setOpen(null)} className="text-muted hover:text-brand">
                {t("menuClose")} ✕
              </button>
            </div>
          </div>
          <div className={`grid gap-4 ${openSections.length > 1 ? "md:grid-cols-2 xl:grid-cols-3" : ""}`}>
            {openSections.map(({ scope, section: s }) => {
              const can = lines(t(`${scope}.${s.key}.can`));
              const locked = lines(t(`${scope}.${s.key}.${scope === "admin" ? "limits" : "cannot"}`));
              return (
                <section key={`${scope}.${s.key}`} className="flex flex-col gap-2">
                  {openSections.length > 1 ? (
                    <h3 className="text-sm font-bold text-brand">{t(`${scope}.${s.key}.name`)}</h3>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    {s.actions.map((a) => (
                      <Link
                        key={a.key}
                        href={a.href}
                        className={`${a.primary ? buttonStyles.primary : buttonStyles.secondary} min-h-9 px-3 text-sm no-underline`}
                      >
                        {t(`actions.${a.key}`)}
                      </Link>
                    ))}
                  </div>
                  <ul className="flex flex-col gap-1 text-sm">
                    {can.map((line) => (
                      <li key={line} className="flex gap-2">
                        <span aria-hidden="true" className="text-teal">
                          ✓
                        </span>
                        <span>
                          <span className="sr-only">{t("allowed")}: </span>
                          {line}
                        </span>
                      </li>
                    ))}
                    {locked.map((line) => (
                      <li key={line} className="flex gap-2 text-muted">
                        <span aria-hidden="true">🔒</span>
                        <span>
                          <span className="sr-only">
                            {scope === "admin" ? t("limits") : t("notAllowed")}:{" "}
                          </span>
                          {line}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
