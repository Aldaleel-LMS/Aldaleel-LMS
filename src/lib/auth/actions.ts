import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser, invalidateCurrentUser } from "./dal";
import { publicEnv } from "@/lib/env";
import { safeNextPath, splitLocale } from "./paths";
import { homePortal } from "./roles";
import {
  fieldErrors,
  forgotSchema,
  loginSchema,
  registerSchema,
  resetSchema,
  type FieldErrors,
} from "@/lib/validation/auth";

export type AuthState = { error?: string; fieldErrors?: FieldErrors; values?: Record<string, string> };

type AuthErrorLike = { code?: string; status?: number; name?: string };

function localeOf(formData: FormData): Locale {
  const v = formData.get("locale");
  return typeof v === "string" && hasLocale(routing.locales, v) ? v : routing.defaultLocale;
}

function str(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
}

/**
 * True when the request never got an answer from Supabase (offline, DNS, CORS, timeout).
 * supabase-js also raises AuthRetryableFetchError for HTTP 5xx answers, so the name alone
 * is not enough: only a missing status (0) means the server was not reached.
 */
function isNetworkError(error: AuthErrorLike): boolean {
  if (error.status !== undefined && error.status >= 500) return false;
  return error.name === "AuthRetryableFetchError" || error.name === "TypeError" || error.status === 0;
}

/** Map Supabase auth errors to translation keys under "Auth.errors". */
export function authErrorKey(error: AuthErrorLike): string {
  if (error.code === "email_not_confirmed") return "emailNotConfirmed";
  if (
    error.status === 429 ||
    error.code === "over_request_rate_limit" ||
    error.code === "over_email_send_rate_limit"
  )
    return "rateLimited";
  if (error.code === "invalid_credentials") return "invalidCredentials";
  if (error.code === "user_already_exists" || error.code === "email_exists") return "emailTaken";
  if (error.code === "email_address_invalid") return "emailRejected";
  if (error.code === "weak_password") return "passwordRejected";
  if (error.code === "same_password") return "passwordSame";
  if (error.code === "signup_disabled") return "signupDisabled";
  // The Email provider is switched off in Supabase (Authentication → Sign In / Providers → Email).
  if (error.code === "email_provider_disabled") return "emailLoginDisabled";
  if (isNetworkError(error)) return "network";
  // 5xx, e.g. "unexpected_failure" when Auth cannot send the confirmation email (SMTP settings).
  if (error.status !== undefined && error.status >= 500) return "server";
  return "generic";
}

/** Errors that belong under one field rather than in the banner above the form. */
const FIELD_OF: Record<string, string> = {
  emailTaken: "email",
  emailRejected: "email",
  passwordRejected: "password",
  passwordSame: "password",
};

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
  let result;
  try {
    result = await supabase.auth.signInWithPassword(parsed.data);
  } catch {
    return { error: "network", values };
  }
  const { data, error } = result;
  if (error || !data.user) return { error: error ? authErrorKey(error) : "generic", values };
  invalidateCurrentUser();

  const next = str(formData, "next");
  if (next) redirect(safeNextPath(next, locale));

  // Loads the profile and roles once; the portal page that opens next reuses them.
  const user = await getCurrentUser();
  redirect(`/${locale}${homePortal(user?.roles ?? [])}`);
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const locale = localeOf(formData);
  const values = {
    fullName: str(formData, "fullName"),
    email: str(formData, "email"),
    phone: str(formData, "phone"),
    country: str(formData, "country"),
    city: str(formData, "city"),
  };
  const parsed = registerSchema.safeParse({ ...values, password: str(formData, "password") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  let error: AuthErrorLike | null;
  try {
    ({ error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        // The database trigger validates and stores these; role is always "student".
        data: {
          full_name_en: parsed.data.fullName,
          phone: parsed.data.phone,
          country: parsed.data.country,
          city: parsed.data.city,
          locale,
        },
        emailRedirectTo: confirmUrl(`/${locale}/account`),
      },
    }));
  } catch {
    return { error: "network", values };
  }
  if (error) {
    const key = authErrorKey(error);
    const field = FIELD_OF[key];
    return field ? { fieldErrors: { [field]: key }, values } : { error: key, values };
  }

  redirect(`/${locale}/auth/check-email`);
}

export async function requestPasswordReset(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const locale = localeOf(formData);
  const values = { email: str(formData, "email") };
  const parsed = forgotSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  let error: AuthErrorLike | null;
  try {
    ({ error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: confirmUrl(`/${locale}/auth/reset-password`),
    }));
  } catch {
    return { error: "network", values };
  }
  if (error) {
    const key = authErrorKey(error);
    // Unknown emails still go to "check your email", so accounts can't be enumerated here.
    if (key === "rateLimited" || key === "network" || key === "server") return { error: key, values };
  }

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

  // Replacing a temporary password: it is asked for and sent along. A reset link has none.
  const current = formData.has("current") ? str(formData, "current") : null;
  if (current !== null) {
    if (!current) return { fieldErrors: { current: "required" } };
    if (current === parsed.data.password) return { fieldErrors: { password: "passwordSame" } };
    const email = typeof data.claims.email === "string" ? data.claims.email : "";
    const check = await supabase.auth.signInWithPassword({ email, password: current });
    if (check.error) {
      const key = authErrorKey(check.error);
      return key === "invalidCredentials" ? { fieldErrors: { current: "currentWrong" } } : { error: key };
    }
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
    ...(current !== null ? { current_password: current } : {}),
    data: { must_change_password: false },
  });
  if (error) {
    const key = authErrorKey(error);
    return FIELD_OF[key] === "password" ? { fieldErrors: { password: key } } : { error: key };
  }
  // The new access token no longer carries the "must change password" flag.
  await supabase.auth.refreshSession();
  invalidateCurrentUser();

  const user = await getCurrentUser();
  const home = homePortal(user?.roles ?? []);
  redirect(`/${locale}${home}/${home === "/account" ? "?password=updated" : ""}`);
}

export async function signOut(formData: FormData): Promise<void> {
  const locale = localeOf(formData);
  const supabase = await createClient();
  await supabase.auth.signOut();
  invalidateCurrentUser();
  redirect(`/${locale}`);
}
