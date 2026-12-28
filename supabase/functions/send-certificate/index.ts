// Certificates → Issued certificates: "Send certificate to the trainer". Sends one certificate of a
// trainee of Ahmed Aldeib, with its PDF, to Aldeib's own platform. Only active admins may call it.
// The partner key never reaches the browser.
//
// Secrets: COMPANY_GROUPS_API_KEY (the same key as for groups), ALLOWED_ORIGIN.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { corsHeaders, json, ok, originAllowed } from "../_shared/cors.ts";

const PARTNER = "https://nniixkrejckzifrxyupm.supabase.co/functions/v1/company-certificates";
const TRAINER_CODE = "A";
const COURSES: Record<string, string> = { PMP: "pmp", CAPM: "capm", RMP: "rmp", ACP: "acp", CP: "pmicp", PMOCP: "pmocp" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** 3 MB of PDF, in Base64 characters. */
const LIMIT = 4 * 1024 * 1024;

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
  const [{ data: role }, { data: me }] = await Promise.all([
    caller.from("user_roles").select("role_code").eq("user_id", who.user.id).eq("role_code", "admin").maybeSingle(),
    caller.from("profiles").select("is_active").eq("id", who.user.id).maybeSingle(),
  ]);
  if (!role || !me?.is_active) return json(request, 403, "notAllowed");

  const key = Deno.env.get("COMPANY_GROUPS_API_KEY")?.trim();
  if (!key) return json(request, 503, "no_key");

  const body = (await request.json().catch(() => null)) as { certificateId?: unknown; pdf?: unknown } | null;
  const id = typeof body?.certificateId === "string" && UUID.test(body.certificateId) ? body.certificateId : "";
  const pdf = typeof body?.pdf === "string" ? body.pdf : "";
  // "JVBER" is "%PDF" in Base64.
  if (!id || !pdf.startsWith("JVBER") || !/^[A-Za-z0-9+/]+={0,2}$/.test(pdf.slice(-100))) return json(request, 400, "invalid");
  if (pdf.length > LIMIT) return json(request, 413, "too_large");

  // Everything but the file comes from the database, read as the signed-in admin.
  const found = await caller
    .from("issued_certificates")
    .select("cert_no, reg_no, holder_name_en, holder_name_ar, issued_at, revoked_at, enrollments(user_id, trainer_id, reg_no, trainee_code, course_groups(courses(code)))")
    .eq("id", id)
    .maybeSingle();
  if (found.error) return json(request, 500, "generic");
  const c = found.data;
  const e = c?.enrollments as unknown as
    | { user_id: string; trainer_id: string | null; reg_no: string | null; trainee_code: string | null; course_groups: { courses: { code: string } | null } | null }
    | null;
  if (!c || !e || c.revoked_at) return json(request, 404, "notFound");
  const trainer = await caller.from("profiles").select("trainer_code").eq("id", e.trainer_id ?? "00000000-0000-0000-0000-000000000000").maybeSingle();
  if (trainer.data?.trainer_code !== TRAINER_CODE) return json(request, 400, "wrong_trainer");
  const courseId = COURSES[e.course_groups?.courses?.code ?? ""];
  if (!courseId) return json(request, 400, "unknown_course");

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const [profile, account] = await Promise.all([
    caller.from("profiles").select("member_code").eq("id", e.user_id).maybeSingle(),
    admin.auth.admin.getUserById(e.user_id),
  ]);
  // The same trainee number that was sent with the group.
  const traineeNumber = e.reg_no ?? e.trainee_code ?? profile.data?.member_code ?? "";
  const name = (c.holder_name_en || c.holder_name_ar || "").trim().slice(0, 120);
  if (!traineeNumber || !name || !c.cert_no) return json(request, 400, "invalid");

  let response: Response;
  try {
    response = await fetch(PARTNER, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8", "x-api-key": key },
      body: JSON.stringify({
        course_id: courseId,
        trainee_number: traineeNumber,
        trainee_name: name,
        ...(account.data.user?.email ? { email: account.data.user.email } : {}),
        certificate_number: c.cert_no.slice(0, 60),
        issued_at: c.issued_at.slice(0, 10),
        pdf_base64: pdf,
      }),
      signal: AbortSignal.timeout(30_000),
      redirect: "error",
    });
  } catch {
    return json(request, 502, "network");
  }
  const reply = (await response.json().catch(() => ({}))) as { error?: unknown };
  if (response.status !== 200 && response.status !== 201) {
    return json(request, 502, typeof reply.error === "string" ? reply.error.slice(0, 60) : `http_${response.status}`);
  }
  return ok(request, { ok: true });
});
