"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Alert as UsageAlert } from "@/lib/admin/supabase-monitor";

/**
 * Usage warning across the Admin dashboard. Reads the alerts stored with the last
 * Supabase sync (admins only, via RLS); shows nothing when there are none.
 */
export function SupabaseAlertBanner() {
  const t = useTranslations("SupabaseCC");
  const locale = useLocale();
  const pathname = usePathname();
  const [alerts, setAlerts] = useState<UsageAlert[]>([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const supabase = await createClient();
      const [{ data: snap }, { data: settings }] = await Promise.all([
        supabase.from("supabase_usage_snapshots").select("alerts").order("created_at", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("supabase_monitor_settings").select("alerts_enabled").maybeSingle(),
      ]);
      if (!alive || !snap || settings?.alerts_enabled === false) return;
      setAlerts(Array.isArray(snap.alerts) ? (snap.alerts as unknown as UsageAlert[]) : []);
    })().catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  // The Control Center shows its own, always-current alerts.
  if (!alerts.length || pathname.replace(/\/$/, "") === "/admin/settings/supabase") return null;
  const top = alerts[0];
  const pct = new Intl.NumberFormat(locale === "ar" ? "ar-LY" : "en-GB", { maximumFractionDigits: 0 }).format(top.percent);
  const severe = top.threshold >= 95;
  return (
    <div
      role="alert"
      className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border-s-4 px-4 py-3 text-sm ${
        severe ? "border-danger bg-danger-light text-[#8F1D14]" : "border-gold bg-gold-light text-gold-text"
      }`}
    >
      <span>
        {t("banner", { resource: t(`res.${top.key}`), percent: pct })}
        {alerts.length > 1 ? ` · ${t("bannerMore", { count: alerts.length - 1 })}` : ""}
      </span>
      <Link href="/admin/settings/supabase" className="font-semibold">
        {t("bannerLink")}
      </Link>
    </div>
  );
}
