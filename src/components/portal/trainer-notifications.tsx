"use client";

import { useCallback, useEffect, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { pick } from "@/lib/i18n/pick";
import { createClient } from "@/lib/supabase/client";

type Notice = {
  id: string;
  title_ar: string;
  title_en: string;
  body_ar: string | null;
  body_en: string | null;
  read_at: string | null;
  created_at: string;
};

/** Arrivals from the company. Opening the list marks them read. */
export function TrainerNotifications() {
  const t = useTranslations("TrainerPanel");
  const format = useFormatter();
  const locale = useLocale() as "ar" | "en";
  const [notices, setNotices] = useState<Notice[]>([]);
  const [open, setOpen] = useState(false);
  const unread = notices.filter((n) => !n.read_at).length;

  const load = useCallback(async () => {
    const { data } = await createClient()
      .from("notifications")
      .select("id, title_ar, title_en, body_ar, body_en, read_at, created_at")
      .in("kind", ["group_sent", "certificate_sent"])
      .order("created_at", { ascending: false })
      .limit(20);
    if (data) setNotices(data);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the list arrives after the request
    void load();
    const again = window.setInterval(() => void load(), 60_000);
    return () => window.clearInterval(again);
  }, [load]);

  async function toggle() {
    setOpen(!open);
    const ids = notices.filter((n) => !n.read_at).map((n) => n.id);
    if (open) return void load();
    if (ids.length) await createClient().from("notifications").update({ read_at: new Date().toISOString() }).in("id", ids);
  }

  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant="secondary" aria-expanded={open} onClick={() => void toggle()} className="self-start">
        {t("notifications")}
        {unread ? <span className="ms-2 rounded-full bg-danger px-2 text-sm text-white">{unread}</span> : null}
      </Button>
      {open ? (
        <ul className="flex max-w-xl flex-col divide-y divide-line rounded-xl border border-line bg-white">
          {notices.length === 0 ? <li className="px-4 py-3 text-sm text-muted">{t("noNotifications")}</li> : null}
          {notices.map((n) => (
            <li key={n.id} className={`px-4 py-3 text-sm ${n.read_at ? "" : "font-semibold"}`}>
              {pick(n, "title", locale)} — <bdi>{pick(n, "body", locale)}</bdi>
              <span className="block text-xs font-normal text-muted">
                {format.dateTime(new Date(n.created_at), { dateStyle: "medium", timeStyle: "short" })}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
