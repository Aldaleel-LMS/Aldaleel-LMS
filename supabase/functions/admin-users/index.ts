// Admin > Users: create an account, or get a new set-password link for one.
//
// Creating an auth user needs the service role, which must never reach the static site,
// so it happens here. The browser sends the signed-in admin's JWT; this function checks
// that the caller is an active admin, then:
//   create: creates the auth user (email confirmed, no password), fills the profile
//           (name, phone, join date), sets the chosen role, and returns a one-time
//           token_hash for a password-setup link.
//   link:   returns a new token_hash for an account that has never signed in.
// No email is sent: the admin copies the link to the person (Resend is not set up yet).
// The site turns the token into /{locale}/auth/confirm/?token_hash=…&type=recovery.
//
// Secrets: SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by
// Supabase; ALLOWED_ORIGIN is shared with the other functions.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { corsHeaders, json, ok, originAllowed } from "../_shared/cors.ts";
import { samePhone, validateNewUser } from "../_shared/new-user.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json(request, 400, "invalid");
  }

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  async function setupToken(email: string) {
    const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email });
    return error ? null : data.properties.hashed_token;
  }

  if (body.action === "link") {
    const id = typeof body.user_id === "string" && UUID.test(body.user_id) ? body.user_id : null;
    if (!id) return json(request, 400, "invalid");
    const { data, error } = await admin.auth.admin.getUserById(id);
    if (error || !data.user?.email) return json(request, 404, "invalid");
    // Only for accounts that were never used, so this can't be used to enter someone's account.
    if (data.user.last_sign_in_at) return json(request, 409, "alreadySignedIn");
    const token = await setupToken(data.user.email);
    if (!token) return json(request, 500, "generic");
    return ok(request, { user_id: id, token_hash: token });
  }

  if (body.action !== "create") return json(request, 400, "invalid");
  const parsed = validateNewUser(body);
  if (!parsed.ok) return json(request, 400, "checkFields", { fieldErrors: parsed.fieldErrors });
  const v = parsed.value;

  if (v.phone) {
    // Stored numbers vary in spacing and country code, so compare them as digits.
    const { data: phones, error } = await admin.from("profiles").select("phone").not("phone", "is", null).range(0, 19999);
    if (error) return json(request, 500, "generic");
    if (phones.some((p) => samePhone(p.phone, v.phone!))) {
      return json(request, 409, "phoneTaken", { fieldErrors: { phone: "phoneTaken" } });
    }
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: v.email,
    email_confirm: true,
    user_metadata: { full_name_ar: v.full_name_ar, full_name_en: v.full_name_en ?? "", locale: "ar" },
  });
  if (createError || !created.user) {
    const code = (createError as { code?: string } | null)?.code;
    if (code === "email_exists" || /already been registered|already exists/i.test(createError?.message ?? "")) {
      return json(request, 409, "emailTaken", { fieldErrors: { email: "emailTaken" } });
    }
    return json(request, 500, "generic");
  }
  const id = created.user.id;
  const warnings: string[] = [];

  // The on_auth_user_created trigger made the profile and the default "student" role.
  const profile: Record<string, string> = {};
  if (v.phone) profile.phone = v.phone;
  if (v.joined_on) profile.created_at = `${v.joined_on}T12:00:00Z`;
  if (Object.keys(profile).length) {
    const { error } = await admin.from("profiles").update(profile).eq("id", id);
    if (error) warnings.push("profile");
  }

  // Role changes go through the admin's own session, so RLS and the audit log see the admin.
  if (v.role !== "student") {
    const { error: grantError } = await caller.from("user_roles").insert({ user_id: id, role_code: v.role });
    if (grantError && grantError.code !== "23505") warnings.push("role");
    else {
      const { error } = await caller.from("user_roles").delete().eq("user_id", id).eq("role_code", "student");
      if (error) warnings.push("role");
    }
  }

  const token = await setupToken(v.email);
  if (!token) warnings.push("link");
  return ok(request, { user_id: id, token_hash: token, warnings });
});
