import type { Locale } from "@/i18n/routing";

/** The locale of the page being shown. Set once per render by the locale layout. */
let current: Locale = "ar";
export function setRuntimeLocale(l: Locale) {
  current = l;
}
export function runtimeLocale(): Locale {
  return current;
}
