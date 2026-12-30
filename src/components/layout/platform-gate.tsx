"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { buttonStyles, darkButtonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { getCurrentUser } from "@/lib/auth/dal";
import { usePlatform } from "@/lib/site/platform";

/**
 * The announcement bar, and the maintenance page in place of the site while maintenance is on.
 * Administrators keep working, with a reminder on top; signing in stays open so they can get in.
 */
export function PlatformGate({ children }: { children: React.ReactNode }) {
  const t = useTranslations("Maintenance");
  const locale = useLocale();
  const pathname = usePathname();
  const { isOn, text } = usePlatform();
  const closed = isOn("platform.maintenance");
  const [admin, setAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    if (!closed) return;
    let gone = false;
    getCurrentUser()
      .then((u) => !gone && setAdmin(!!u?.roles.includes("admin")))
      .catch(() => !gone && setAdmin(false));
    return () => {
      gone = true;
    };
  }, [closed, pathname]);

  const announcement = isOn("platform.announcement") ? text("platform.announcement_text", locale) : "";
  const passes = !closed || admin || pathname.startsWith("/auth");
  if (!passes && admin === null) return null;
  if (!passes) return <MaintenancePage />;
  return (
    <>
      {closed && admin ? (
        <p role="status" className="flex flex-wrap items-center justify-center gap-3 bg-gold-light px-4 py-2 text-center font-semibold text-gold-text">
          {t("adminNotice")}
          <Link href="/admin/settings?tab=maintenance" className="text-gold-text underline">
            {t("settings")}
          </Link>
        </p>
      ) : null}
      {announcement ? (
        <p role="status" className="whitespace-pre-line bg-accent px-4 py-2 text-center font-bold text-white">
          {announcement}
        </p>
      ) : null}
      {children}
    </>
  );
}

function MaintenancePage() {
  const t = useTranslations("Maintenance");
  const meta = useTranslations("Meta");
  const locale = useLocale();
  const { text } = usePlatform();
  const until = text("platform.maintenance_until", locale);
  const button = buttonStyles.primary.replace("bg-brand ", "bg-accent ");
  return (
    <main
      id="main"
      className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-[radial-gradient(circle_at_50%_0,color-mix(in_srgb,var(--color-brand)_55%,var(--color-brand-deep)),var(--color-brand-deep)_70%)] px-4 py-12 text-center text-white"
    >
      <p className="text-lg font-bold">{meta("siteName")}</p>
      <Icon name="tools" className="size-16" />
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="max-w-xl whitespace-pre-line text-lg">{text("platform.maintenance_message", locale) || t("body")}</p>
      {until ? (
        <p className="font-semibold">
          {t("until")} <bdi>{until}</bdi>
        </p>
      ) : null}
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => window.location.reload()} className={button}>
          {t("retry")}
        </button>
        <Link href="/auth/login" className={`${darkButtonStyles.outline} no-underline`}>
          {t("staff")}
        </Link>
      </div>
    </main>
  );
}
