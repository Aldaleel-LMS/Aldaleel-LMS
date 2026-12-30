"use client";

import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";

/** Returns to the previous screen; shown everywhere but the home page. */
export function BackButton() {
  const t = useTranslations("Nav");
  const router = useRouter();
  const pathname = usePathname();
  if (pathname === "/") return null;
  return (
    <button
      type="button"
      // A page opened directly has nothing behind it, so it goes home instead.
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
      className="flex min-h-9 items-center gap-1 rounded-lg border border-white/30 bg-white/5 px-3 font-semibold text-white hover:bg-white/15"
    >
      <span aria-hidden="true" className="ltr:hidden">
        →
      </span>
      <span aria-hidden="true" className="rtl:hidden">
        ←
      </span>
      {t("back")}
    </button>
  );
}
