import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import type { Locale } from "@/i18n/routing";
import type { Tables } from "@/lib/supabase/database.types";
import { isRole, type Role } from "./roles";
import { clearBrowserCache } from "@/lib/runtime/browser-cache";
import { clearRenderedCache } from "@/lib/runtime/async-element";
import { revalidatePath } from "@/lib/runtime/cache";

export type CurrentUser = {
  id: string;
  email: string | null;
  profile: Tables<"profiles"> | null;
  roles: Role[];
  /** True for an account an admin created with a temporary password, until its owner picks their own. */
  mustChangePassword?: boolean;
  /** An administrator with two-step sign-in on who has not yet entered the code in this session. */
  mfaRequired?: boolean;
};

// Supabase's public signing keys. getClaims() checks the session's signature with them in
// the browser, but fetches them on every page load: a round trip to eu-west-1 before any
// other read can start. They are public, so they are kept for a few hours; a key that is
// not in the kept set is fetched as before. PostgREST verifies every request regardless.
const JWKS_KEY = "aldaleel:jwks";
const JWKS_TTL_MS = 6 * 60 * 60_000;
// The last profile and roles of the signed-in user, for this tab only (see loadCurrentUser).
const USER_KEY = "aldaleel:user";

type StoredJwks = { at: number; keys: unknown[] };

function readJson<T>(storage: () => Storage, key: string): T | null {
  try {
    const raw = storage().getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(storage: () => Storage, key: string, value: unknown) {
  try {
    if (value === null) storage().removeItem(key);
    else storage().setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: nothing is kept */
  }
}

const local = () => localStorage;
const session = () => sessionStorage;

function keptJwks(): unknown[] | undefined {
  if (typeof window === "undefined") return undefined;
  const kept = readJson<StoredJwks>(local, JWKS_KEY);
  return kept && Date.now() - kept.at < JWKS_TTL_MS && kept.keys.length > 0 ? kept.keys : undefined;
}

/**
 * The kept signing keys, or (with a session to check) a fresh copy that is then kept.
 * Without a session there is nothing to verify, so nothing is fetched.
 */
async function signingKeys(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<unknown[] | undefined> {
  if (typeof window === "undefined") return undefined;
  const kept = keptJwks();
  if (kept) return kept;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return undefined;
  try {
    const res = await fetch(`${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/.well-known/jwks.json`, {
      headers: { apikey: publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY },
    });
    const body = (await res.json()) as { keys?: unknown[] };
    const fetched = res.ok && Array.isArray(body.keys) ? body.keys : [];
    if (fetched.length === 0) return undefined;
    writeJson(local, JWKS_KEY, { at: Date.now(), keys: fetched });
    return fetched;
  } catch {
    // getClaims fetches them itself.
    return undefined;
  }
}

async function readProfileAndRoles(
  supabase: Awaited<ReturnType<typeof createClient>>,
  id: string,
  email: string | null,
  mustChangePassword: boolean,
): Promise<CurrentUser> {
  const [{ data: profile }, { data: roleRows }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
    supabase.from("user_roles").select("role_code").eq("user_id", id),
  ]);
  // A deactivated account keeps its session cookie but gets no roles.
  const active = profile?.is_active ?? false;
  const roles = active ? (roleRows ?? []).map((r) => r.role_code).filter(isRole) : [];
  let mfaRequired = false;
  if (roles.includes("admin")) {
    // Read from the session in the browser: no extra request.
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    mfaRequired = aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2";
  }
  return { id, email, profile: profile ?? null, roles, mustChangePassword, mfaRequired };
}

/**
 * The signed-in user, verified in the browser (getClaims checks the JWT signature).
 * Profile and roles are read through RLS, so a user can only ever load their own rows.
 *
 * On a fresh page load in the same tab the last profile and roles are shown at once and
 * read again behind them; if they changed, every page reloads its data. They only shape
 * menus and page guards: every read and write is still checked by RLS on the server.
 */
async function loadCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const keys = await signingKeys(supabase);
  const { data, error } = await supabase.auth.getClaims(undefined, keys ? { keys: keys as never } : {});
  const claims = data?.claims;
  if (error || !claims?.sub) {
    if (typeof window !== "undefined") writeJson(session, USER_KEY, null);
    return null;
  }

  const id = claims.sub;
  const email = typeof claims.email === "string" ? claims.email : null;
  // Set by the create-user function; cleared when the owner saves a password of their own.
  const mustChangePassword = claims.user_metadata?.must_change_password === true;
  const kept = typeof window !== "undefined" ? readJson<CurrentUser>(session, USER_KEY) : null;
  const fresh = readProfileAndRoles(supabase, id, email, mustChangePassword).then((user) => {
    if (typeof window !== "undefined") writeJson(session, USER_KEY, user);
    return user;
  });
  if (kept?.id !== id) return fresh;

  void fresh
    .then((user) => {
      if (JSON.stringify(user) === JSON.stringify(kept)) return;
      memo = { at: Date.now(), value: Promise.resolve(user) };
      revalidatePath();
    })
    .catch(() => undefined);
  return kept;
}

// The original app cached this per request. In the browser every page, layout and header
// asks for it, and each lookup is a round trip to Supabase, so one lookup is shared for two
// minutes. Sign-in, sign-out, a profile save and any change Supabase reports for the session
// start from a fresh lookup (see invalidateCurrentUser). RLS checks every read regardless.
let memo: { at: number; value: Promise<CurrentUser | null> } | null = null;
const MEMO_MS = 2 * 60_000;
let watching = false;

/** Forgets the signed-in user and everything read on their behalf. */
export function invalidateCurrentUser() {
  memo = null;
  if (typeof window !== "undefined") writeJson(session, USER_KEY, null);
  clearBrowserCache();
  clearRenderedCache();
}

async function watchSession() {
  if (watching || typeof window === "undefined") return;
  watching = true;
  const supabase = await createClient();
  let current: string | null | undefined;
  supabase.auth.onAuthStateChange((event, session) => {
    const id = session?.user?.id ?? null;
    // INITIAL_SESSION and token refreshes keep the same person: nothing to forget.
    if (current !== undefined && (id !== current || event === "USER_UPDATED")) invalidateCurrentUser();
    current = id;
  });
}

export function getCurrentUser(): Promise<CurrentUser | null> {
  void watchSession();
  if (!memo || Date.now() - memo.at > MEMO_MS) {
    const value = loadCurrentUser();
    memo = { at: Date.now(), value };
    // A failed lookup (offline, timeout) is not kept.
    value.catch(() => {
      if (memo?.value === value) memo = null;
    });
  }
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

/** True when the signed-in user holds the admin role itself (trainers share the admin dashboard). */
export async function isAdmin(): Promise<boolean> {
  return (await getCurrentUser())?.roles.includes("admin") ?? false;
}

export function displayName(user: CurrentUser, locale: Locale): string | null {
  const p = user.profile;
  if (!p) return null;
  return (locale === "ar" ? p.full_name_ar || p.full_name_en : p.full_name_en || p.full_name_ar) ?? null;
}
