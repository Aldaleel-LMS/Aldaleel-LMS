// Admin form: create a user account (name, email, temporary password, role).
// Only active admins may call it. The account is created already confirmed, so the person
// can sign in at once with the temporary password the admin typed. The password is never
// stored or logged here; it goes straight to Supabase Auth.
//
// The service-role key is a built-in secret of the Edge runtime (SUPABASE_SERVICE_ROLE_KEY);
// it never reaches the browser. Optional secret: ALLOWED_ORIGIN.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { corsHeaders, json, ok, originAllowed } from "../_shared/cors.ts";

const ROLES = ["student", "trainer", "registrar"] as const;
type Role = (typeof ROLES)[number];

type Body = { email: string; password: string; fullName: string; locale: "ar" | "en"; role: Role };

function parseBody(raw: unknown): Body | null {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Record<string, unknown>;
  if (typeof b.email !== "string" || typeof b.password !== "string" || typeof b.fullName !== "string") return null;
  const email = b.email.trim().toLowerCase();
  const fullName = b.fullName.trim();
  if (email.length < 3 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  if (fullName.length < 2 || fullName.length > 120) return null;
  const role = ROLES.find((r) => r === b.role);
  if (!role) return null;
  return { email, password: b.password, fullName, locale: b.locale === "en" ? "en" : "ar", role };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
  if (request.method !== "POST") return json(request, 405, "notAllowed");
  if (!originAllowed(request)) return json(request, 403, "notAllowed");

  const auth = request.headers.get("Authorization");
  if (!auth) return json(request, 401, "signIn");
  const asCaller = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });
  const { data: who } = await asCaller.auth.getUser();
  if (!who.user) return json(request, 401, "signIn");

  // Same rule as private.has_role('admin'): the role, on an active profile.
  const [{ data: role }, { data: me }] = await Promise.all([
    asCaller.from("user_roles").select("role_code").eq("user_id", who.user.id).eq("role_code", "admin").maybeSingle(),
    asCaller.from("profiles").select("is_active").eq("id", who.user.id).maybeSingle(),
  ]);
  if (!role || !me?.is_active) return json(request, 403, "notAllowed");

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json(request, 400, "invalid");
  }
  const body = parseBody(raw);
  if (!body) return json(request, 400, "invalid");
  if (body.password.length < 8 || body.password.length > 72) return json(request, 400, "passwordShort");
  if (!/\p{L}/u.test(body.password) || !/\d/.test(body.password)) return json(request, 400, "passwordWeak");

  const service = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // The signup trigger reads these, creates the profile and gives the "student" role.
  const isArabic = /[؀-ۿ]/.test(body.fullName);
  const { data: created, error } = await service.auth.admin.createUser({
    email: body.email,
    password: body.password,
    email_confirm: true,
    user_metadata: {
      locale: body.locale,
      ...(isArabic ? { full_name_ar: body.fullName } : { full_name_en: body.fullName }),
    },
  });
  if (error || !created.user) {
    const msg = (error?.message ?? "").toLowerCase();
    if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
      return json(request, 409, "emailTaken");
    }
    if (msg.includes("password")) return json(request, 400, "passwordWeak");
    return json(request, 500, "createFailed");
  }

  if (body.role !== "student") {
    const { error: roleError } = await service
      .from("user_roles")
      .insert({ user_id: created.user.id, role_code: body.role });
    if (roleError && roleError.code !== "23505") {
      // The account exists; the admin can add the role from the users list.
      return ok(request, { id: created.user.id, roleFailed: true });
    }
  }

  return ok(request, { id: created.user.id });
});
