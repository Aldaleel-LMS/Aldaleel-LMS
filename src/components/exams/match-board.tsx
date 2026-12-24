"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

/**
 * Items on one side, mixed targets on the other. Drag an item onto its target, or
 * tap the item and then the target (touch screens have no drag).
 */
export function MatchBoard({
  items,
  targets,
  value,
  onChange,
}: {
  items: { id: string; label: string }[];
  targets: { value: string; label: string }[];
  value: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
}) {
  const t = useTranslations("ExamPlayer");
  const [picked, setPicked] = useState<string | null>(null);

  const place = (item: string | null, target: string | null) => {
    if (!item) return;
    const next = { ...value };
    if (target === null) delete next[item];
    else next[item] = target;
    setPicked(null);
    onChange(next);
  };

  const chip = (i: { id: string; label: string }) => (
    <button
      key={i.id}
      type="button"
      draggable
      aria-pressed={picked === i.id}
      onDragStart={(e) => e.dataTransfer.setData("text/plain", i.id)}
      onClick={(e) => {
        e.stopPropagation();
        setPicked(picked === i.id ? null : i.id);
      }}
      className={`min-h-11 cursor-grab rounded-lg border px-3 py-2 text-start ${
        picked === i.id ? "border-brand bg-brand text-white" : "border-brand-2 bg-white"
      }`}
    >
      {i.label}
    </button>
  );

  const zone = (target: string | null) => ({
    onDragOver: (e: React.DragEvent) => e.preventDefault(),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      const id = e.dataTransfer.getData("text/plain");
      if (items.some((i) => i.id === id)) place(id, target);
    },
    onClick: () => place(picked, target),
  });

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">{t("matchHelp")}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div {...zone(null)} className="flex min-h-24 flex-col gap-2 rounded-lg border border-dashed border-line p-3">
          {items.filter((i) => !value[i.id]).map(chip)}
        </div>
        <ul className="flex flex-col gap-2">
          {targets.map((target) => (
            <li key={target.value} {...zone(target.value)} className="flex flex-col gap-2 rounded-lg border border-line bg-canvas p-3">
              <button type="button" className="min-h-8 text-start font-semibold">
                {target.label}
              </button>
              {items.filter((i) => value[i.id] === target.value).map(chip)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
