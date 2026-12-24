import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";

export type TranslateLang = "ar" | "en";

/**
 * Why a translation did not come back:
 * - notEnabled: the translate function is not deployed or has no API key yet
 * - failed: anything else (network, provider, refusal); the admin types it by hand
 */
export type TranslateResult = { ok: true; text: string } | { ok: false; reason: "notEnabled" | "failed" };

export const TRANSLATE_MAX_CHARS = 2000;

/** Asks the admin-only `translate` Edge Function for one field. No API key lives in the browser. */
export async function translateText(text: string, from: TranslateLang, to: TranslateLang): Promise<TranslateResult> {
  const value = text.trim();
  if (!value || value.length > TRANSLATE_MAX_CHARS || from === to) return { ok: false, reason: "failed" };
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { ok: false, reason: "failed" };
    const res = await fetch(`${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/translate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        apikey: publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify({ text: value, from, to }),
    });
    const body = (await res.json().catch(() => ({}))) as { text?: unknown; error?: unknown };
    if (res.ok && typeof body.text === "string" && body.text.trim()) return { ok: true, text: body.text.trim() };
    // 404: the function is not deployed; 503 notEnabled: deployed without a key.
    if (res.status === 404 || body.error === "notEnabled") return { ok: false, reason: "notEnabled" };
    return { ok: false, reason: "failed" };
  } catch {
    // A function that was never deployed can also fail its CORS preflight.
    return { ok: false, reason: "notEnabled" };
  }
}

export type AssistMode = "translate" | "explain";

export type AssistDraft =
  | {
      mode: "translate";
      /** The language the stem and answers were translated into. */
      to: TranslateLang;
      stem: string;
      answers: { id: string; label: string }[];
    }
  | { mode: "explain"; explanation_ar: string; explanation_en: string };

export type AssistResult = { ok: true; draft: AssistDraft } | { ok: false; reason: "notEnabled" | "failed" };

/** Asks the admin-only `question-assist` Edge Function for a draft of one question. */
export async function requestAssist(questionId: string, mode: AssistMode): Promise<AssistResult> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { ok: false, reason: "failed" };
    const res = await fetch(`${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/question-assist`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        apikey: publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify({ questionId, mode }),
    });
    const body = (await res.json().catch(() => ({}))) as { mode?: unknown; error?: unknown };
    if (res.ok && body.mode === mode) return { ok: true, draft: body as AssistDraft };
    if ((res.status === 404 && body.error !== "invalid") || body.error === "notEnabled") {
      return { ok: false, reason: "notEnabled" };
    }
    return { ok: false, reason: "failed" };
  } catch {
    return { ok: false, reason: "notEnabled" };
  }
}
