import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Locale } from "@/i18n/routing";
import type { Tables } from "@/lib/supabase/database.types";
import { isRole, type Role } from "./roles";

export type CurrentUser = {
  id: string;
  email: string | null;
  profile: Tables<"profiles"> | null;
  roles: Role[];
};

/**
 * The signed-in user for this request, verified on the server (JWT signature
 * checked by getClaims). Profile and roles are read through RLS, so a user can
 * only ever load their own rows. Cached per request.
 */
async function loadCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;

  const [{ data: profile }, { data: roleRows }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", claims.sub).maybeSingle(),
    supabase.from("user_roles").select("role_code").eq("user_id", claims.sub),
  ]);

  // A deactivated account keeps its session cookie but gets no roles.
  const active = profile?.is_active ?? false;
  const roles = active ? (roleRows ?? []).map((r) => r.role_code).filter(isRole) : [];

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    profile: profile ?? null,
    roles,
  };
}

// The original app cached this per request. In the browser a page and its layouts all ask
// within the same moment, so share one lookup for a few seconds. Sign-in, sign-out and
// every refresh start from a fresh lookup (see invalidateCurrentUser).
let memo: { at: number; value: Promise<CurrentUser | null> } | null = null;
const MEMO_MS = 4000;

export function invalidateCurrentUser() {
  memo = null;
}

export function getCurrentUser(): Promise<CurrentUser | null> {
  if (!memo || Date.now() - memo.at > MEMO_MS) memo = { at: Date.now(), value: loadCurrentUser() };
  return memo.value;
}

export async function requireUser(locale: Locale, nextPath: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${locale}/auth/login/?next=${encodeURIComponent(nextPath)}`);
  }
  return user;
}

/** True when the user holds at least one of the given roles. Admins pass every check. */
export function hasAnyRole(user: CurrentUser, allowed: readonly Role[]): boolean {
  return user.roles.includes("admin") || user.roles.some((r) => allowed.includes(r));
}

export function displayName(user: CurrentUser, locale: Locale): string | null {
  const p = user.profile;
  if (!p) return null;
  return (locale === "ar" ? p.full_name_ar || p.full_name_en : p.full_name_en || p.full_name_ar) ?? null;
}
