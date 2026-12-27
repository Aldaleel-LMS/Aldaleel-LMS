"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

const KNOWN = ["no_key", "unauthorized", "not_configured", "wrong_trainer", "unknown_course", "no_trainees", "missing_name", "network", "notAllowed"];

/** Sends a group to the trainer's own platform; without a group, two made-up trainees to try the link. */
export function SendGroup({ groupId, count = 0 }: { groupId?: string; count?: number }) {
  const t = useTranslations("Admin.groups.send");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function send(body: { groupId: string } | { test: true }) {
    setBusy(true);
    setResult(null);
    try {
      const { data } = await createClient().auth.getSession();
      const res = await fetch(`${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/send-group`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${data.session?.access_token ?? ""}`,
        },
        body: JSON.stringify(body),
      });
      const reply = (await res.json()) as { ok?: boolean; error?: string; count?: number; warnings?: number };
      if (reply.ok) {
        const sent = t("sent", { count: reply.count ?? 0 });
        setResult({ tone: "success", text: reply.warnings ? `${sent} ${t("warnings")}` : sent });
      } else {
        const code = reply.error ?? "";
        setResult({ tone: "error", text: KNOWN.includes(code) ? t(`errors.${code}`) : t("failed", { code }) });
      }
    } catch {
      setResult({ tone: "error", text: t("errors.network") });
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <div>
        {groupId ? (
          <Button type="button" disabled={busy || count === 0} onClick={() => window.confirm(t("confirm", { count })) && send({ groupId })}>
            {t("button")}
          </Button>
        ) : (
          <Button type="button" variant="secondary" disabled={busy} onClick={() => send({ test: true })}>
            {t("test")}
          </Button>
        )}
      </div>
      {result ? <Alert tone={result.tone}>{result.text}</Alert> : null}
    </div>
  );
}
