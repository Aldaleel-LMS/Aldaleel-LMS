// Courses → Groups: "Send the group to the trainer". Sends one of Ahmed Aldeib's groups (or, with
// { test: true }, two made-up trainees) to Aldeib's own platform. Only active admins may call it.
// The partner key never reaches the browser.
//
// Secrets: COMPANY_GROUPS_API_KEY (given to or by the trainer), ALLOWED_ORIGIN.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { corsHeaders, json, ok, originAllowed } from "../_shared/cors.ts";

const PARTNER = "https://nniixkrejckzifrxyupm.supabase.co/functions/v1/company-groups";
const TRAINER_CODE = "A";
const COURSES: Record<string, string> = { PMP: "pmp", CAPM: "capm", RMP: "rmp", ACP: "acp", CP: "pmicp", PMOCP: "pmocp" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Trainee = { trainee_number: string; name: string; email?: string; phone?: string };

const SAMPLE = {
  group_id: "TEST-GROUP-001",
  course_id: "pmp",
  group_name: "TEST - sample group",
  trainees: [
    { trainee_number: "TEST-001", name: "Sample Trainee One", email: "one@example.com" },
    { trainee_number: "TEST-002", name: "Sample Trainee Two" },
  ] as Trainee[],
};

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

  const body = (await request.json().catch(() => null)) as { groupId?: unknown; test?: unknown } | null;
  let payload: Record<string, unknown> & { trainees: Trainee[] };
  if (body?.test === true) {
    payload = SAMPLE;
  } else {
    const groupId = typeof body?.groupId === "string" && UUID.test(body.groupId) ? body.groupId : "";
    if (!groupId) return json(request, 400, "invalid");
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    // Tables are read as the signed-in admin (row security applies): the service role has no table
    // rights in this project. It is used only to look up sign-in emails.
    const [group, trainers, members] = await Promise.all([
      caller.from("course_groups").select("code, starts_on, ends_on, courses(code, title_en)").eq("id", groupId).maybeSingle(),
      caller.from("group_trainers").select("trainer_id").eq("group_id", groupId),
      // Paid registrations only.
      caller.from("enrollments").select("user_id, reg_no, trainee_code").eq("group_id", groupId)
        .in("status", ["confirmed", "completed"]).limit(1000),
    ]);
    if (group.error || trainers.error || members.error) return json(request, 500, "generic");
    if (!group.data) return json(request, 404, "notFound");
    const ids = (trainers.data ?? []).map((t) => t.trainer_id);
    const theirs = await caller.from("profiles").select("id").in("id", ids).eq("trainer_code", TRAINER_CODE);
    if (!theirs.data?.length) return json(request, 400, "wrong_trainer");
    const course = group.data.courses as unknown as { code: string; title_en: string } | null;
    const courseId = COURSES[course?.code ?? ""];
    if (!courseId) return json(request, 400, "unknown_course");

    const trainees: Trainee[] = [];
    const rows = members.data ?? [];
    for (let i = 0; i < rows.length; i += 20) {
      const part = await Promise.all(rows.slice(i, i + 20).map(async (m) => {
        const [profile, account] = await Promise.all([
          caller.from("profiles").select("full_name_en, full_name_ar, phone, member_code").eq("id", m.user_id).single(),
          admin.auth.admin.getUserById(m.user_id),
        ]);
        const p = profile.data;
        if (!p) return null;
        const t: Trainee = {
          trainee_number: m.reg_no ?? m.trainee_code ?? p.member_code ?? "",
          name: (p.full_name_en || p.full_name_ar || "").trim(),
        };
        if (account.data.user?.email) t.email = account.data.user.email;
        if (p.phone) t.phone = p.phone;
        return t.name ? t : null;
      }));
      for (const t of part) if (t) trainees.push(t);
    }
    // A missing person must not be silently left out.
    if (trainees.length !== rows.length) return json(request, 400, "missing_name");
    if (!trainees.length) return json(request, 400, "no_trainees");
    payload = {
      group_id: groupId,
      course_id: courseId,
      course_name: course!.title_en,
      group_name: group.data.code,
      group_code: group.data.code.slice(0, 30),
      ...(group.data.starts_on ? { starts_at: group.data.starts_on } : {}),
      ...(group.data.ends_on ? { ends_at: group.data.ends_on } : {}),
      trainees,
    };
  }

  let response: Response;
  try {
    response = await fetch(PARTNER, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8", "x-api-key": key },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20_000),
      redirect: "error",
    });
  } catch {
    return json(request, 502, "network");
  }
  const reply = (await response.json().catch(() => ({}))) as { error?: unknown; trainees_total?: unknown; warnings?: unknown };
  if (response.status !== 200 && response.status !== 201) {
    return json(request, 502, typeof reply.error === "string" ? reply.error.slice(0, 60) : `http_${response.status}`);
  }
  return ok(request, {
    ok: true,
    count: typeof reply.trainees_total === "number" ? reply.trainees_total : payload.trainees.length,
    warnings: Array.isArray(reply.warnings) ? reply.warnings.length : 0,
  });
});
