"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getPublicSettings } from "@/lib/catalog/queries";
import { REVALIDATE_EVENT } from "@/lib/runtime/async-element";
import { controlValue, lookVars, type ControlKey } from "./appearance";
import { LOOK_STORAGE } from "./look-script";

type Values = Record<string, { ar: string; en: string }>;
const NONE: Values = {};
const KEPT = /^(theme|exam|platform)\./;

let current: Values = NONE;
let read = false;
const listeners = new Set<() => void>();

/** The last known settings, kept on this device so a page opens in the right look at once. */
function snapshot(): Values {
  if (!read) {
    read = true;
    try {
      current = (JSON.parse(localStorage.getItem(LOOK_STORAGE) ?? "{}") as { values?: Values }).values ?? NONE;
    } catch {
      // Storage is off or holds something else: the built-in design is used until the settings arrive.
    }
  }
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function applyLook(vars: Record<string, string | null>) {
  const { style } = document.documentElement;
  for (const [name, value] of Object.entries(vars)) {
    if (value) style.setProperty(name, value);
    else style.removeProperty(name);
  }
}

export const savedLook = () => lookVars((key) => snapshot()[key]?.ar);

async function refresh() {
  const rows = await getPublicSettings();
  // Nothing at all means the read failed, not that every setting was cleared.
  if (rows.size === 0) return;
  current = Object.fromEntries(
    [...rows].filter(([key]) => KEPT.test(key)).map(([key, r]) => [key, { ar: r.value_ar ?? "", en: r.value_en ?? "" }]),
  );
  const vars = savedLook();
  applyLook(vars);
  try {
    const css = Object.fromEntries(Object.entries(vars).filter(([, v]) => v));
    localStorage.setItem(LOOK_STORAGE, JSON.stringify({ css, values: current }));
  } catch {
    // Not kept: the settings are read again on the next visit.
  }
  listeners.forEach((l) => l());
}

/** Loads the platform's settings once per visit and after each save. */
export function PlatformSettings() {
  useEffect(() => {
    const load = () => void refresh().catch(() => undefined);
    load();
    window.addEventListener(REVALIDATE_EVENT, load);
    return () => window.removeEventListener(REVALIDATE_EVENT, load);
  }, []);
  return null;
}

/** The settings in force, for components that change with them. */
export function usePlatform() {
  const values = useSyncExternalStore(subscribe, snapshot, () => NONE);
  return {
    control: (key: ControlKey) => controlValue(key, values[key]?.ar),
    isOn: (key: ControlKey) => controlValue(key, values[key]?.ar) === "on",
    text: (key: string, locale: string) =>
      (locale === "en" ? values[key]?.en || values[key]?.ar : values[key]?.ar || values[key]?.en) || "",
  };
}
