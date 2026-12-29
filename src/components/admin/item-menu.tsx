"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useReadOnly } from "@/components/ui/read-only";

export type MenuItem = { label: string; onSelect: () => void; danger?: boolean; disabled?: boolean };

/** The three-dots button: everything that can be done with one item. */
export function ItemMenu({ items }: { items: MenuItem[] }) {
  const t = useTranslations("Forms");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const readOnly = useReadOnly();

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  if (readOnly) return null;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={t("options")}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-xl font-bold text-brand hover:bg-surface"
      >
        ⋮
      </button>
      {open ? (
        <ul className="absolute end-0 top-full z-20 min-w-48 rounded-lg border border-line bg-white py-1 shadow-lg">
          {items.map((item) => (
            <li key={item.label}>
              <button
                type="button"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={`block w-full px-4 py-2 text-start text-sm font-medium hover:bg-surface disabled:opacity-40 ${item.danger ? "text-danger" : ""}`}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
