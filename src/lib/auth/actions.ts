import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { invalidateCurrentUser } from "./dal";
import { publicEnv } from "@/lib/env";
import { safeNextPath, splitLocale } from "./paths";
import { homePortal, isRole } from "./roles";
import {
  fieldErrors,
  forgotSchema,
  loginSchema,
  registerSchema,
  resetSchema,
  splitName,
  type FieldErrors,
} from "@/lib/validation/auth";

export type AuthState = { error?: string; fieldErrors?: FieldErrors; values?: Record<string, string> };

function localeOf(formData: FormData): Locale {
  const v = formData.get("locale");
  return typeof v === "string" && hasLocale(routing.locales, v) ? v : routing.defaultLocale;
}

function str(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
}

/** Map Supabase auth errors to translation keys without leaking whether an account exists. */
function authErrorKey(error: { code?: string; status?: number }): string {
  if (error.code === "email_not_confirmed") return "emailNotConfirmed";
  if (
    error.status === 429 ||
    error.code === "over_request_rate_limit" ||
    error.code === "over_email_send_rate_limit"
  )
    return "rateLimited";
  if (error.code === "invalid_credentials") return "invalidCredentials";
  return "generic";
}

function confirmUrl(next: string) {
  // The static site confirms the link in the browser, on /{locale}/auth/confirm/.
  const { locale } = splitLocale(next);
  return `${publicEnv.NEXT_PUBLIC_SITE_URL}/${locale}/auth/confirm/?next=${encodeURIComponent(next)}`;
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const locale = localeOf(formData);
  const parsed = loginSchema.safeParse({
    email: str(formData, "email"),
    password: str(formData, "password"),
  });
  const values = { email: str(formData, "email") };
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) return { error: error ? authErrorKey(error) : "generic", values };
  invalidateCurrentUser();

  const next = str(formData, "next");
  if (next) redirect(safeNextPath(next, locale));

  const { data: rows } = await supabase.from("user_roles").select("role_code").eq("user_id", data.user.id);
  const roles = (rows ?? []).map((r) => r.role_code).filter(isRole);
  redirect(`/${locale}${homePortal(roles)}`);
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const locale = localeOf(formData);
  const values = { fullName: str(formData, "fullName"), email: str(formData, "email") };
  const parsed = registerSchema.safeParse({ ...values, password: str(formData, "password") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      // The database trigger validates and stores these; role is always "student".
      data: { ...splitName(parsed.data.fullName), locale },
      emailRedirectTo: confirmUrl(`/${locale}/learn`),
    },
  });
  // An already-registered email gets the same answer, so accounts can't be enumerated.
  if (error && error.code !== "user_already_exists") return { error: authErrorKey(error), values };

  redirect(`/${locale}/auth/check-email`);
}

export async function requestPasswordReset(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const locale = localeOf(formData);
  const values = { email: str(formData, "email") };
  const parsed = forgotSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: confirmUrl(`/${locale}/auth/reset-password`),
  });
  if (error && authErrorKey(error) === "rateLimited") return { error: "rateLimited", values };

  redirect(`/${locale}/auth/check-email`);
}

export async function updatePassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const locale = localeOf(formData);
  const parsed = resetSchema.safeParse({
    password: str(formData, "password"),
    confirm: str(formData, "confirm"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return { error: "linkExpired" };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: authErrorKey(error) };
  invalidateCurrentUser();

  redirect(`/${locale}/learn/?password=updated`);
}

export async function signOut(formData: FormData): Promise<void> {
  const locale = localeOf(formData);
  const supabase = await createClient();
  await supabase.auth.signOut();
  invalidateCurrentUser();
  redirect(`/${locale}`);
}
