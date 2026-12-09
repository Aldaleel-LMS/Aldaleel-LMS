// Browser-side calls to the admin-users Edge Function (Admin > Users).
// The service role stays in the function; this file only uses the signed-in admin's session.
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { revalidatePath } from "@/lib/runtime/cache";
import type { Locale } from "@/i18n/routing";
import { validateNewUser } from "../../../supabase/functions/_shared/new-user";

export { NEW_USER_ROLES, samePhone, validateNewUser } from "../../../supabase/functions/_shared/new-user";

export type UserActionState = {
  ok?: boolean;
  /** Translation key under "Forms.errors". */
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Password-setup link to hand to the new person. */
  link?: string;
  /** Steps that did not finish after the account was made ("profile" | "role" | "link"). */
  warnings?: string[];
};

/** The page that confirms the one-time token and then asks for a new password. */
export function setupLink(tokenHash: string, locale: Locale) {
  const next = `/${locale}/auth/reset-password`;
  const q = new URLSearchParams({ token_hash: tokenHash, type: "recovery", next });
  return `${publicEnv.NEXT_PUBLIC_SITE_URL}/${locale}/auth/confirm/?${q.toString()}`;
}

async function call(body: Record<string, unknown>) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return { status: 401, body: { error: "notAllowed" } as Record<string, unknown> };
  try {
    const res = await fetch(`${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/admin-users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        apikey: publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (res.status === 404 && (json.code === "NOT_FOUND" || !json.error)) return { status: 404, body: { error: "notDeployed" } };
    return { status: res.status, body: json };
  } catch {
    // A function that is not deployed fails the CORS preflight, which surfaces here.
    return { status: 0, body: { error: "notDeployed" } };
  }
}

export async function createUser(formData: FormData, locale: Locale): Promise<UserActionState> {
  const raw = Object.fromEntries([...formData.entries()].filter(([, v]) => typeof v === "string"));
  const parsed = validateNewUser(raw);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors };
  const { status, body } = await call({ action: "create", ...parsed.value });
  if (status !== 200) {
    return {
      error: typeof body.error === "string" ? body.error : "generic",
      fieldErrors: (body.fieldErrors as Record<string, string> | undefined) ?? undefined,
    };
  }
  revalidatePath("/", "layout");
  const tokenHash = typeof body.token_hash === "string" ? body.token_hash : null;
  return {
    ok: true,
    link: tokenHash ? setupLink(tokenHash, locale) : undefined,
    warnings: Array.isArray(body.warnings) ? (body.warnings as string[]) : [],
  };
}

export async function newSetupLink(userId: string, locale: Locale): Promise<UserActionState> {
  const { status, body } = await call({ action: "link", user_id: userId });
  if (status !== 200 || typeof body.token_hash !== "string") {
    return { error: typeof body.error === "string" ? body.error : "generic" };
  }
  return { ok: true, link: setupLink(body.token_hash, locale) };
}
