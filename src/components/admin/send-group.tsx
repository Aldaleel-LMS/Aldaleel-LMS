"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

const KNOWN = ["no_key", "unauthorized", "not_configured", "wrong_trainer", "unknown_course", "no_trainees", "missing_name", "no_trainer", "network", "notAllowed"];
type Trainer = { value: string; label: string; external: boolean };

/**
 * Sends a group to the chosen trainer's panel, and also to the trainer's own platform when they have one.
 * Without a group, sends two made-up trainees to try that link.
 */
export function SendGroup({
  groupId,
  count = 0,
  trainerId = "",
  trainers = [],
}: {
  groupId?: string;
  count?: number;
  trainerId?: string;
  trainers?: Trainer[];
}) {
  const t = useTranslations("Admin.groups.send");
  const [busy, setBusy] = useState(false);
  const [chosen, setChosen] = useState(trainers.some((x) => x.value === trainerId) ? trainerId : "");
  const external = trainers.some((x) => x.value === chosen && x.external);
  const [result, setResult] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function send(body: { groupId: string } | { test: true }) {
    setBusy(true);
    setResult(null);
    try {
      let panel = "";
      if ("groupId" in body) {
        if (chosen !== trainerId) {
          const moved = await createClient().rpc("assign_group_trainer", { p_group_id: body.groupId, p_trainer_id: chosen });
          if (moved.error) {
            setResult({ tone: "error", text: t(`errors.${moved.error.code === "42501" ? "notAllowed" : "no_trainer"}`) });
            setBusy(false);
            return;
          }
        }
        const { error } = await createClient().rpc("send_group_to_trainer", { p_group_id: body.groupId });
        if (error) {
          setResult({ tone: "error", text: t(`errors.${error.code === "42501" ? "notAllowed" : error.hint === "no_trainer" ? "no_trainer" : "network"}`) });
          setBusy(false);
          return;
        }
        panel = t("toPanel");
        if (!external) {
          setResult({ tone: "success", text: panel });
          setBusy(false);
          return;
        }
      }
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
        setResult({ tone: "success", text: [panel, sent, reply.warnings ? t("warnings") : ""].filter(Boolean).join(" ") });
      } else {
        const code = reply.error ?? "";
        setResult({ tone: "error", text: [panel, KNOWN.includes(code) ? t(`errors.${code}`) : t("failed", { code })].filter(Boolean).join(" ") });
      }
    } catch {
      setResult({ tone: "error", text: t("errors.network") });
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-3">
        {groupId ? (
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t("to")}
            <select
              value={chosen}
              onChange={(e) => setChosen(e.target.value)}
              className="min-h-11 rounded-lg border border-line bg-white px-3 font-normal"
            >
              <option value="">{t("choose")}</option>
              {trainers.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {groupId ? (
          <Button type="button" disabled={busy || count === 0 || !chosen} onClick={() => window.confirm(t(external ? "confirm" : "confirmPanel", { count })) && send({ groupId })}>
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
