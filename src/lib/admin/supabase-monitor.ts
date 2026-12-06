// Browser-side access to the Supabase Control Center. Privileged calls go through the
// supabase-usage Edge Function; this file only uses the signed-in admin's session.
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import {
  DEFAULT_SETTINGS,
  type DailyPoint,
  type Facts,
  type Settings,
} from "../../../supabase/functions/_shared/usage-model";

export * from "../../../supabase/functions/_shared/usage-model";

export type UsageResponse = {
  facts: Facts;
  synced_at: string;
  cached: boolean;
  rate_limited: boolean;
  next_refresh_seconds?: number;
};

export type UsageError = "notAllowed" | "signIn" | "notDeployed" | "network" | "generic";

export async function fetchUsage(force = false): Promise<{ data?: UsageResponse; error?: UsageError }> {
  try {
    const supabase = await createClient();
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) return { error: "signIn" };
    const res = await fetch(`${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/supabase-usage`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        apikey: publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify({ force }),
    });
    if (res.ok) return { data: (await res.json()) as UsageResponse };
    const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
    if (res.status === 404 || body.code === "NOT_FOUND") return { error: "notDeployed" };
    if (res.status === 401) return { error: "signIn" };
    if (res.status === 403) return { error: "notAllowed" };
    return { error: "generic" };
  } catch {
    // A function that is not deployed fails the CORS preflight, which surfaces here.
    return { error: "network" };
  }
}

/** The last saved sync, read directly (RLS: admins only). Shown while a new sync runs. */
export async function lastSnapshot(): Promise<UsageResponse | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("supabase_usage_snapshots")
    .select("created_at, payload")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  return { facts: data.payload as unknown as Facts, synced_at: data.created_at, cached: true, rate_limited: false };
}

export async function loadSettings(): Promise<Settings> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("supabase_monitor_settings")
    .select("alerts_enabled, thresholds, billing_cycle_day, plan_override")
    .maybeSingle();
  if (!data) return DEFAULT_SETTINGS;
  return {
    alerts_enabled: data.alerts_enabled,
    thresholds: data.thresholds,
    billing_cycle_day: data.billing_cycle_day,
    plan_override: (data.plan_override as Settings["plan_override"]) ?? null,
  };
}

export async function saveSettings(s: Settings): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("supabase_monitor_settings")
    .update({
      alerts_enabled: s.alerts_enabled,
      thresholds: s.thresholds,
      billing_cycle_day: s.billing_cycle_day,
      plan_override: s.plan_override,
    })
    .eq("id", 1);
  return !error;
}

export async function loadHistory(days = 120): Promise<Record<string, DailyPoint[]>> {
  const supabase = await createClient();
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const { data } = await supabase
    .from("supabase_usage_daily")
    .select("day, metric, value")
    .gte("day", since)
    .order("day")
    .limit(5000);
  const out: Record<string, DailyPoint[]> = {};
  for (const r of data ?? []) (out[r.metric] ??= []).push({ day: r.day, value: Number(r.value) });
  return out;
}
