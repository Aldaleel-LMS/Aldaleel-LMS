// Admin → Users → "Add user": creates a confirmed account with a temporary password and an
// optional staff role (trainer, registrar or admin). The signup trigger adds the profile and
// the "student" role; this function adds the staff role on top.
// The service key stays here (Supabase provides it to every function) and is used only to create
// the account. The staff role is granted with the caller's own session, so the database applies
// the same rules as the Users page (the service role has no grant on user_roles).
// Active admins may call it, and the registration manager for trainee accounts only; and the password is neither stored nor logged by this function: it goes to Auth and into the welcome email only.
//
// The new holder is emailed a welcome with the temporary password (see welcome.ts).
//
// Secrets: ALLOWED_ORIGIN, RESEND_API_KEY, EMAIL_FROM.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { corsHeaders, json, ok, originAllowed } from "../_shared/cors.ts";
import { sendWelcome } from "./welcome.ts";

const ROLES = ["student", "trainer", "registrar", "admin"] as const;
type Role = (typeof ROLES)[number];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function parseBody(body: unknown) {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const name = typeof b.name === "string" ? b.name.trim() : "";
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  const password = typeof b.password === "string" ? b.password : "";
  const role = ROLES.find((r) => r === b.role);
  const locale = b.locale === "en" ? "en" : "ar";
  if (name.length < 2 || name.length > 120) return { error: "invalid" };
  if (!EMAIL.test(email) || email.length > 254) return { error: "invalid" };
  if (password.length < 8 || password.length > 72) return { error: "passwordShort" };
  if (!/\p{L}/u.test(password) || !/\d/.test(password)) return { error: "passwordWeak" };
  if (!role) return { error: "invalid" };
  return { name, email, password, role: role as Role, locale };
}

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

  // Same rule as private.has_role(): the role, on an active profile.
  const [{ data: roles }, { data: me }] = await Promise.all([
    caller.from("user_roles").select("role_code").eq("user_id", who.user.id).in("role_code", ["admin", "registrar"]),
    caller.from("profiles").select("is_active").eq("id", who.user.id).maybeSingle(),
  ]);
  if (!roles?.length || !me?.is_active) return json(request, 403, "notAllowed");
  const isAdmin = roles.some((r) => r.role_code === "admin");

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json(request, 400, "invalid");
  }
  const parsed = parseBody(raw);
  if (!parsed) return json(request, 400, "invalid");
  if ("error" in parsed) return json(request, 400, parsed.error as string);
  // The registration manager creates trainee accounts only.
  if (!isAdmin && parsed.role !== "student") return json(request, 403, "notAllowed");

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const arabic = /\p{Script=Arabic}/u.test(parsed.name);
  const { data: created, error } = await admin.auth.admin.createUser({
    email: parsed.email,
    password: parsed.password,
    email_confirm: true,
    user_metadata: {
      [arabic ? "full_name_ar" : "full_name_en"]: parsed.name,
      locale: parsed.locale,
      // The temporary password must be replaced at first sign-in (the portal checks this flag).
      must_change_password: true,
    },
  });
  if (error || !created.user) {
    const taken = error?.message?.toLowerCase().includes("already") || error?.status === 422;
    return json(request, taken ? 409 : 500, taken ? "emailTaken" : "generic");
  }

  if (parsed.role !== "student") {
    const { error: roleError } = await caller
      .from("user_roles")
      .insert({ user_id: created.user.id, role_code: parsed.role });
    if (roleError) {
      // Leave no half-made account behind.
      await admin.auth.admin.deleteUser(created.user.id);
      return json(request, 500, "generic");
    }
  }
  // The account stands even when the email cannot go; the caller is told.
  return ok(request, { id: created.user.id, email: await sendWelcome(parsed) });
});
