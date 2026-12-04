// Transactional email through Resend (replaces the server-side sendEmail of the Next.js app).
// Secrets: RESEND_API_KEY, EMAIL_FROM, ALLOWED_ORIGIN. Without the first two it does nothing.
//
// To stop it being used as an open mail relay, a caller may only email their own address,
// unless they are an administrator (who notifies trainees about payments).
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { corsHeaders, json, ok, originAllowed } from "../_shared/cors.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
  if (request.method !== "POST") return json(request, 405, "notAllowed");
  if (!originAllowed(request)) return json(request, 403, "notAllowed");

  const auth = request.headers.get("Authorization");
  if (!auth) return json(request, 401, "signIn");
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return json(request, 401, "signIn");

  let body: { to?: unknown; subject?: unknown; text?: unknown };
  try {
    body = await request.json();
  } catch {
    return json(request, 400, "invalid");
  }
  const { to, subject, text } = body;
  if (typeof to !== "string" || typeof subject !== "string" || typeof text !== "string") return json(request, 400, "invalid");
  if (subject.length > 200 || text.length > 5000 || !/^[^@\s]+@[^@\s]+$/.test(to)) return json(request, 400, "invalid");

  if (to.toLowerCase() !== (user.email ?? "").toLowerCase()) {
    const { data: roles } = await supabase.from("user_roles").select("role_code").eq("user_id", user.id);
    if (!(roles ?? []).some((r) => r.role_code === "admin")) return json(request, 403, "notAllowed");
  }

  const key = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("EMAIL_FROM");
  if (!key || !from) return ok(request, { status: "skipped" });
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, text }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok ? ok(request, { status: "sent" }) : json(request, 502, "failed");
  } catch {
    return json(request, 502, "failed");
  }
});
