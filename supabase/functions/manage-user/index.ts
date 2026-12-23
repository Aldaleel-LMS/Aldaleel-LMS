// Admin → Users: set a temporary password, change the email, force a password change at next
// sign-in, or delete ANOTHER account. Only active admins may call it; an admin
// changes their own password on the account page instead.
// Every change is written to the audit log first (public.admin_log_credential_change, called
// with the admin's own session); if that fails nothing is changed. The passwords are neither
// stored nor logged by this function.
//
// Secrets: ALLOWED_ORIGIN.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { corsHeaders, json, ok, originAllowed } from "../_shared/cors.ts";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Parsed =
  | { error: string }
  | { action: "set_password"; userId: string; password: string }
  | { action: "set_email"; userId: string; email: string }
  | { action: "force_change"; userId: string }
  | { action: "delete"; userId: string };

function parseBody(body: unknown): Parsed | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const userId = typeof b.userId === "string" ? b.userId : "";
  if (!UUID.test(userId)) return { error: "invalid" };
  if (b.action === "force_change") return { action: "force_change", userId };
  if (b.action === "delete") return { action: "delete", userId };
  if (b.action === "set_email") {
    const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
    if (!EMAIL.test(email) || email.length > 254) return { error: "invalid" };
    return { action: "set_email", userId, email };
  }
  if (b.action === "set_password") {
    const password = typeof b.password === "string" ? b.password : "";
    if (password.length < 8 || password.length > 72) return { error: "passwordShort" };
    if (!/\p{L}/u.test(password) || !/\d/.test(password)) return { error: "passwordWeak" };
    return { action: "set_password", userId, password };
  }
  return { error: "invalid" };
}

const LOG_ACTION = {
  set_password: "password_reset",
  set_email: "email_change",
  force_change: "force_password_change",
  delete: "user_delete",
} as const;

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
  if (request.method !== "POST") return json(request, 405, "notAllowed");
  if (!originAllowed(request)) return json(request, 403, "notAllowed");

  const auth = request.headers.get("Authorization");
  if (!auth) return json(request, 401, "signIn");
  const url = Deno.env.get("SUPABASE_URL")!;
  const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });
  const { data: who } = await caller.auth.getUser();
  if (!who.user) return json(request, 401, "signIn");

  // Same rule as private.has_role('admin'): the role, on an active profile.
  const [{ data: role }, { data: me }] = await Promise.all([
    caller.from("user_roles").select("role_code").eq("user_id", who.user.id).eq("role_code", "admin").maybeSingle(),
    caller.from("profiles").select("is_active").eq("id", who.user.id).maybeSingle(),
  ]);
  if (!role || !me?.is_active) return json(request, 403, "notAllowed");

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json(request, 400, "invalid");
  }
  const parsed = parseBody(raw);
  if (!parsed) return json(request, 400, "invalid");
  if ("error" in parsed) return json(request, 400, parsed.error);
  if (parsed.userId === who.user.id) return json(request, 400, "notSelf");

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: target } = await admin.auth.admin.getUserById(parsed.userId);
  if (!target.user) return json(request, 404, "notFound");

  // Audit first: no record, no change.
  const { error: logError } = await caller.rpc("admin_log_credential_change", {
    p_user: parsed.userId,
    p_action: LOG_ACTION[parsed.action],
  });
  if (logError) return json(request, 500, "generic");

  if (parsed.action === "delete") {
    // Registrations and receipts keep their owner (ON DELETE RESTRICT): such accounts are only disabled.
    const { error: deleteError } = await admin.auth.admin.deleteUser(parsed.userId);
    return deleteError ? json(request, 409, "userHasRecords") : ok(request, { ok: true });
  }

  const metadata = { ...(target.user.user_metadata ?? {}) };
  let attrs: Record<string, unknown>;
  if (parsed.action === "set_email") {
    attrs = { email: parsed.email, email_confirm: true };
  } else {
    // The owner must replace a temporary password at next sign-in.
    attrs = { user_metadata: { ...metadata, must_change_password: true } };
    if (parsed.action === "set_password") attrs.password = parsed.password;
  }
  const { error } = await admin.auth.admin.updateUserById(parsed.userId, attrs);
  if (error) {
    const msg = (error.message ?? "").toLowerCase();
    if (parsed.action === "set_email" && (msg.includes("already") || error.status === 422)) {
      return json(request, 409, "emailTaken");
    }
    if (msg.includes("password")) return json(request, 400, "passwordWeak");
    return json(request, 500, "generic");
  }
  return ok(request, { ok: true });
});
