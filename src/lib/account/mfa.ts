import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser, invalidateCurrentUser } from "@/lib/auth/dal";
import { homePortal } from "@/lib/auth/roles";
import type { AuthState } from "@/lib/auth/actions";

/** Two-step sign-in (an authenticator-app code) for administrators. */

const CODE = /^\d{6}$/;

async function verifiedTotp() {
  const supabase = await createClient();
  const { data } = await supabase.auth.mfa.listFactors();
  return { supabase, factor: data?.totp?.[0] ?? null };
}

export async function hasMfa(): Promise<boolean> {
  return (await verifiedTotp()).factor !== null;
}

export type MfaEnrollment = { factorId: string; qr: string; secret: string } | { error: string };

/** Starts setup: returns the QR code and the typed secret. Nothing is protected until the first code is confirmed. */
export async function startMfaEnrollment(): Promise<MfaEnrollment> {
  const supabase = await createClient();
  const { data: list } = await supabase.auth.mfa.listFactors();
  // A half-finished earlier setup would block a new one with the same name.
  for (const f of list?.all ?? []) {
    if (f.factor_type === "totp" && f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: `Aldaleel ${Date.now()}`,
  });
  if (error || !data) return { error: "mfaStartFailed" };
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

/** Confirms setup with the first code from the app. */
export async function confirmMfaEnrollment(factorId: string, code: string): Promise<{ ok: true } | { error: string }> {
  if (!CODE.test(code.trim())) return { error: "mfaWrong" };
  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
  if (error) return { error: "mfaWrong" };
  invalidateCurrentUser();
  return { ok: true };
}

/** Turns two-step sign-in off. Supabase only allows it in a session that already passed the code check. */
export async function disableMfa(): Promise<{ ok: true } | { error: string }> {
  const { supabase, factor } = await verifiedTotp();
  if (!factor) return { ok: true };
  const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
  if (error) return { error: "mfaDisableFailed" };
  await supabase.auth.refreshSession();
  invalidateCurrentUser();
  return { ok: true };
}

/** The sign-in step: the code from the authenticator app. */
export async function verifyMfaLogin(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const l = formData.get("locale");
  const locale: Locale = typeof l === "string" && hasLocale(routing.locales, l) ? l : routing.defaultLocale;
  const raw = formData.get("code");
  const code = typeof raw === "string" ? raw.replace(/\s/g, "") : "";
  if (!CODE.test(code)) return { fieldErrors: { code: "mfaWrong" } };

  const { supabase, factor } = await verifiedTotp();
  if (!factor) return { error: "generic" };
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) {
    return error.status === 429 || error.code === "over_request_rate_limit"
      ? { error: "rateLimited" }
      : { fieldErrors: { code: "mfaWrong" } };
  }
  invalidateCurrentUser();
  const user = await getCurrentUser();
  redirect(`/${locale}${homePortal(user?.roles ?? [])}`);
}
