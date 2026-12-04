import { createFormatter, createTranslator } from "use-intl/core";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import type { Locale } from "@/i18n/routing";
import { runtimeLocale, setRuntimeLocale } from "./locale";

/**
 * Browser replacement for next-intl/server: same function names and call
 * shapes, so the original server code needs no changes.
 */
const MESSAGES = { ar, en } as const;

type Args = string | { locale?: string; namespace?: string };

function resolve(arg?: Args) {
  const locale = ((typeof arg === "object" && arg?.locale) || runtimeLocale()) as Locale;
  const namespace = typeof arg === "string" ? arg : arg?.namespace;
  return { locale, namespace };
}

export async function getTranslations(arg?: Args) {
  const { locale, namespace } = resolve(arg);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return createTranslator({ locale, messages: MESSAGES[locale] as any, namespace: namespace as any });
}

export async function getFormatter(arg?: { locale?: string }) {
  const { locale } = resolve(arg);
  return createFormatter({ locale, timeZone: "Africa/Tripoli" });
}

export async function getLocale() {
  return runtimeLocale();
}

export function setRequestLocale(locale: string) {
  setRuntimeLocale(locale as Locale);
}
