"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { resetOrderClass, sortableItemClass, useSortableOrder } from "./use-sortable-order";

export type SortableNavItem = { key: string; href: string; label: string; active: boolean };

const NAV = {
  /** Underlined tabs (the course editor). */
  underline: "-mx-1 flex gap-1 overflow-x-auto border-b border-line pb-px",
  /** Tabs in one bordered box (training and registration sections). */
  segmented: "flex w-fit flex-wrap gap-1 rounded-xl border border-line bg-white p-1",
  /** Separate pill buttons (site settings). */
  pills: "flex gap-2",
} as const;

const LINK = {
  underline: (on: boolean) =>
    `whitespace-nowrap border-b-2 px-3 py-2.5 text-sm no-underline ${
      on ? "border-brand font-semibold text-brand" : "border-transparent text-muted hover:text-brand"
    }`,
  segmented: (on: boolean) =>
    `rounded-lg px-4 py-2 text-sm font-semibold no-underline ${
      on ? "bg-brand text-white hover:text-white" : "text-brand hover:bg-brand-light"
    }`,
  pills: (on: boolean) =>
    `rounded-lg px-4 py-2 text-sm font-semibold no-underline ${
      on
        ? "bg-brand text-white hover:text-white"
        : "border border-line bg-white text-brand hover:border-brand-2"
    }`,
} as const;

/** A row of tab links the user can rearrange by dragging. One component for every tab row. */
export function SortableNav({
  items,
  orderKey,
  ariaLabel,
  variant,
  className = "",
}: {
  items: SortableNavItem[];
  /** Where the arrangement is remembered; one key per row (add the role when the row depends on it). */
  orderKey: string;
  ariaLabel: string;
  variant: keyof typeof NAV;
  className?: string;
}) {
  const t = useTranslations("Sortable");
  const hintId = useId();
  const { ordered, getItemProps, customized, reset } = useSortableOrder(orderKey, items, (item) => item.key);
  return (
    <nav aria-label={ariaLabel} aria-describedby={hintId} className={`${NAV[variant]} ${className}`.trim()}>
      <span id={hintId} className="sr-only">
        {t("hint")}
      </span>
      {ordered.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={`${LINK[variant](item.active)} ${sortableItemClass}`}
          {...getItemProps(item.key)}
        >
          {item.label}
        </Link>
      ))}
      {customized ? (
        <button type="button" onClick={reset} className={`${resetOrderClass} print:hidden`}>
          {t("reset")}
        </button>
      ) : null}
    </nav>
  );
}
