"use client";

import { useTranslations } from "next-intl";

/** Translates an error key from a server action ("errors.x" first, then "x"). */
export function useAuthErrorText() {
  const t = useTranslations("Auth");
  return (key?: string) => {
    if (!key) return undefined;
    if (t.has(`errors.${key}`)) return t(`errors.${key}` as "errors.generic");
    if (t.has(key)) return t(key as "linkExpired");
    return t("errors.generic");
  };
}
