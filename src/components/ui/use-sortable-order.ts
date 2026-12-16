"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { DragEvent, KeyboardEvent } from "react";
import { applyOrder, moveKey, parseOrder, shiftKey } from "@/lib/ui/tab-order";

const PREFIX = "aldaleel:tab-order:";
const memory = new Map<string, string>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function read(name: string): string {
  const fallback = memory.get(name);
  if (fallback !== undefined) return fallback;
  try {
    return window.localStorage.getItem(PREFIX + name) ?? "";
  } catch {
    return "";
  }
}

function write(name: string, order: string[] | null) {
  const value = order ? JSON.stringify(order) : null;
  try {
    if (value === null) window.localStorage.removeItem(PREFIX + name);
    else window.localStorage.setItem(PREFIX + name, value);
    memory.delete(name);
  } catch {
    // Storage blocked (private mode, quota): keep the order for this page view only.
    if (value === null) memory.delete(name);
    else memory.set(name, value);
  }
  listeners.forEach((listener) => listener());
}

/**
 * Lets people arrange a row of tabs by dragging them (mouse) or with Alt+Shift+Arrow (keyboard).
 * The order is kept per browser under `storageKey`. It is only a preference: items that are new or
 * no longer allowed (a role change) are handled by `applyOrder`, so permissions never depend on it.
 * Reordering uses the item under the pointer, not its x position, so it works the same in RTL.
 */
export function useSortableOrder<T>(storageKey: string, items: T[], getKey: (item: T) => string) {
  // Server and first client render use the default order; the saved one applies after hydration.
  const raw = useSyncExternalStore(
    subscribe,
    () => read(storageKey),
    () => "",
  );
  const ordered = applyOrder(items, parseOrder(raw), getKey);
  const keys = ordered.map(getKey);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const refocus = useRef<string | null>(null);

  // Moving a node in the DOM can drop its focus, so a keyboard move puts focus back afterwards.
  useEffect(() => {
    const key = refocus.current;
    if (!key) return;
    refocus.current = null;
    const id = `${storageKey}|${key}`;
    const el = Array.from(document.querySelectorAll<HTMLElement>("[data-sort-id]")).find(
      (node) => node.dataset.sortId === id,
    );
    (el?.matches("a,button") ? el : el?.querySelector<HTMLElement>("a,button"))?.focus();
  }, [raw, storageKey]);

  const finish = () => {
    setDragKey(null);
    setOverKey(null);
  };

  /** Props for the element that represents one item (the draggable one). */
  const getItemProps = (key: string) => ({
    draggable: true as const,
    "data-sort-id": `${storageKey}|${key}`,
    "data-dragging": dragKey === key ? "true" : undefined,
    "data-drop-target": dragKey !== null && overKey === key && dragKey !== key ? "true" : undefined,
    onDragStart: (e: DragEvent<HTMLElement>) => {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", key);
      setDragKey(key);
    },
    onDragOver: (e: DragEvent<HTMLElement>) => {
      if (dragKey === null) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (overKey !== key) setOverKey(key);
    },
    onDrop: (e: DragEvent<HTMLElement>) => {
      e.preventDefault();
      if (dragKey !== null) write(storageKey, moveKey(keys, dragKey, key));
      finish();
    },
    onDragEnd: finish,
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (!e.altKey || !e.shiftKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
      e.preventDefault();
      const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
      const step = (e.key === "ArrowRight") === !rtl ? 1 : -1;
      refocus.current = key;
      write(storageKey, shiftKey(keys, key, step));
    },
  });

  return {
    ordered,
    getItemProps,
    customized: parseOrder(raw).length > 0,
    reset: () => write(storageKey, null),
  };
}

/** Classes for the small "reset order" button that sits at the end of a tab row. */
export const resetOrderClass =
  "shrink-0 self-center whitespace-nowrap px-2 text-xs text-muted hover:text-brand";

/** Classes for an item that can be dragged: grab cursor, dimmed while dragged, ring on the target. */
export const sortableItemClass =
  "cursor-grab active:cursor-grabbing data-[dragging=true]:opacity-40 data-[drop-target=true]:ring-2 data-[drop-target=true]:ring-brand";
